package com.yidong.icoa.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.annotation.PostConstruct;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class EnterpriseNameUniquenessService {
    public static final String DUPLICATE_MESSAGE = "数据库中已有该企业，不能重复添加。";

    private final JdbcTemplate jdbcTemplate;

    public EnterpriseNameUniquenessService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists enterprise_name_write_lock (
                  normalized_name varchar(200) primary key,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp
                ) engine=InnoDB default charset=utf8mb4
                """);
    }

    public void assertUnique(String enterpriseName, Ref currentRef, Ref... allowedRefs) {
        if (enterpriseName == null || enterpriseName.trim().isBlank()) return;
        lockName(enterpriseName);
        Match match = findExisting(enterpriseName, currentRef, List.of(allowedRefs));
        if (match != null) {
            throw new IllegalArgumentException(DUPLICATE_MESSAGE);
        }
    }

    public boolean exists(String enterpriseName, Ref currentRef, Ref... allowedRefs) {
        if (enterpriseName == null || enterpriseName.trim().isBlank()) return false;
        lockName(enterpriseName);
        return findExisting(enterpriseName, currentRef, List.of(allowedRefs)) != null;
    }

    public String normalize(String value) {
        if (value == null) return "";
        String text = value.trim()
                .replace('\u3000', ' ')
                .replace('（', '(')
                .replace('）', ')')
                .replace('【', '[')
                .replace('】', ']')
                .replace('｟', '(')
                .replace('｠', ')')
                .replace('－', '-')
                .replace('—', '-')
                .replace('　', ' ');
        text = text.replaceAll("\\s+", " ");
        return text.toLowerCase(Locale.ROOT);
    }

    private Match findExisting(String enterpriseName, Ref currentRef, List<Ref> allowedRefs) {
        String normalized = normalize(enterpriseName);
        for (Match match : loadMatches()) {
            if (!normalized.equals(normalize(match.name()))) continue;
            if (sameRef(match, currentRef)) continue;
            if (allowedRefs.stream().anyMatch(ref -> sameRef(match, ref))) continue;
            return match;
        }
        return null;
    }

    private void lockName(String enterpriseName) {
        String normalized = normalize(enterpriseName);
        if (normalized.isBlank()) return;
        jdbcTemplate.update("""
                insert into enterprise_name_write_lock(normalized_name)
                values(?)
                on duplicate key update updated_at=updated_at
                """, normalized);
        jdbcTemplate.queryForList("""
                select normalized_name from enterprise_name_write_lock
                where normalized_name=? for update
                """, normalized);
    }

    private List<Match> loadMatches() {
        List<Match> rows = new ArrayList<>();
        rows.addAll(query("""
                select 'crm_customer' biz_type, id biz_id, customer_name enterprise_name
                from crm_customer
                where deleted=0 and ifnull(customer_name,'')<>''
                """));
        rows.addAll(query("""
                select 'biz_opportunity' biz_type, id biz_id, customer enterprise_name
                from biz_opportunity
                where deleted=0 and ifnull(customer,'')<>''
                """));
        rows.addAll(query("""
                select 'biz_contract' biz_type, id biz_id, customer_name enterprise_name
                from biz_contract
                where deleted=0 and ifnull(customer_name,'')<>''
                union all
                select 'biz_contract' biz_type, id biz_id, client_company enterprise_name
                from biz_contract
                where deleted=0 and ifnull(client_company,'')<>''
                """));
        return rows;
    }

    private List<Match> query(String sql) {
        try {
            return jdbcTemplate.queryForList(sql).stream()
                    .map(this::toMatch)
                    .toList();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private Match toMatch(Map<String, Object> row) {
        Object id = row.get("biz_id");
        return new Match(
                String.valueOf(row.get("biz_type")),
                id == null ? null : Long.parseLong(String.valueOf(id)),
                String.valueOf(row.get("enterprise_name"))
        );
    }

    private boolean sameRef(Match match, Ref ref) {
        return ref != null && ref.bizType() != null && ref.bizId() != null
                && ref.bizType().equals(match.bizType()) && ref.bizId().equals(match.bizId());
    }

    public record Ref(String bizType, Long bizId) {}

    private record Match(String bizType, Long bizId, String name) {}
}
