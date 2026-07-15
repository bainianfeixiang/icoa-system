package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/product-services")
public class ProductServiceController {
    private final JdbcTemplate jdbcTemplate;

    public ProductServiceController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/suppliers")
    public ApiResponse<List<Map<String, Object>>> suppliers(@RequestParam(required = false) String keyword) {
        StringBuilder sql = new StringBuilder("""
                select s.*,
                       (select count(*) from biz_product_service i where i.deleted=0 and i.supplier_id=s.id) item_count,
                       (select count(*) from biz_project p where p.deleted=0 and p.purchase_unit=s.supplier_name) project_count,
                       (select ifnull(sum(p.purchase_amount),0) from biz_project p where p.deleted=0 and p.purchase_unit=s.supplier_name) purchase_total
                from biz_supplier s
                where s.deleted=0
                """);
        List<Object> params = new ArrayList<>();
        appendKeyword(sql, params, keyword, "s.supplier_name", "s.contact_name", "s.contact_phone");
        sql.append(" order by s.updated_at desc, s.id desc");
        return ApiResponse.ok(jdbcTemplate.queryForList(sql.toString(), params.toArray()));
    }

    @PostMapping("/suppliers")
    public ApiResponse<?> createSupplier(@RequestBody Map<String, Object> data) {
        jdbcTemplate.update("""
                insert into biz_supplier(supplier_name, contact_name, contact_phone, supplier_type, status, remark)
                values(?,?,?,?,?,?)
                """,
                required(data, "supplierName", "供应商名称不能为空"), text(data, "contactName"), text(data, "contactPhone"),
                val(data, "supplierType", "综合供应商"), val(data, "status", "合作中"), text(data, "remark"));
        return ApiResponse.ok(Map.of("message", "供应商已保存"));
    }

    @PutMapping("/suppliers/{id}")
    public ApiResponse<?> updateSupplier(@PathVariable Long id, @RequestBody Map<String, Object> data) {
        int updated = jdbcTemplate.update("""
                update biz_supplier set supplier_name=?, contact_name=?, contact_phone=?, supplier_type=?, status=?, remark=?
                where id=? and deleted=0
                """,
                required(data, "supplierName", "供应商名称不能为空"), text(data, "contactName"), text(data, "contactPhone"),
                val(data, "supplierType", "综合供应商"), val(data, "status", "合作中"), text(data, "remark"), id);
        if (updated == 0) throw new IllegalArgumentException("供应商不存在");
        syncSupplierName(id, text(data, "supplierName"));
        return ApiResponse.ok(Map.of("message", "供应商已更新"));
    }

    @DeleteMapping("/suppliers/{id}")
    public ApiResponse<?> deleteSupplier(@PathVariable Long id) {
        int updated = jdbcTemplate.update("update biz_supplier set status='停用' where id=? and deleted=0", id);
        if (updated == 0) throw new IllegalArgumentException("供应商不存在");
        return ApiResponse.ok(Map.of("message", "供应商已停用"));
    }

    @GetMapping("/items")
    public ApiResponse<List<Map<String, Object>>> items(@RequestParam(required = false) String keyword) {
        StringBuilder sql = new StringBuilder("""
                select i.*, s.supplier_name supplier_display_name
                from biz_product_service i
                left join biz_supplier s on s.id=i.supplier_id and s.deleted=0
                where i.deleted=0
                """);
        List<Object> params = new ArrayList<>();
        appendKeyword(sql, params, keyword, "i.item_name", "i.supplier_name", "i.spec_content");
        sql.append(" order by i.updated_at desc, i.id desc");
        return ApiResponse.ok(jdbcTemplate.queryForList(sql.toString(), params.toArray()));
    }

    @PostMapping("/items")
    public ApiResponse<?> createItem(@RequestBody Map<String, Object> data) {
        SupplierRef supplier = supplierRef(data);
        jdbcTemplate.update("""
                insert into biz_product_service(item_name, item_type, supplier_id, supplier_name, spec_content, unit, reference_price, status, remark)
                values(?,?,?,?,?,?,?,?,?)
                """,
                required(data, "itemName", "产品/服务名称不能为空"), val(data, "itemType", "服务"),
                supplier.id, supplier.name, text(data, "specContent"), text(data, "unit"),
                number(data.get("referencePrice")), val(data, "status", "启用"), text(data, "remark"));
        return ApiResponse.ok(Map.of("message", "产品/服务已保存"));
    }

    @PutMapping("/items/{id}")
    public ApiResponse<?> updateItem(@PathVariable Long id, @RequestBody Map<String, Object> data) {
        SupplierRef supplier = supplierRef(data);
        int updated = jdbcTemplate.update("""
                update biz_product_service set item_name=?, item_type=?, supplier_id=?, supplier_name=?, spec_content=?, unit=?,
                  reference_price=?, status=?, remark=?
                where id=? and deleted=0
                """,
                required(data, "itemName", "产品/服务名称不能为空"), val(data, "itemType", "服务"),
                supplier.id, supplier.name, text(data, "specContent"), text(data, "unit"),
                number(data.get("referencePrice")), val(data, "status", "启用"), text(data, "remark"), id);
        if (updated == 0) throw new IllegalArgumentException("产品/服务不存在");
        return ApiResponse.ok(Map.of("message", "产品/服务已更新"));
    }

    @DeleteMapping("/items/{id}")
    public ApiResponse<?> deleteItem(@PathVariable Long id) {
        int updated = jdbcTemplate.update("update biz_product_service set status='停用' where id=? and deleted=0", id);
        if (updated == 0) throw new IllegalArgumentException("产品/服务不存在");
        return ApiResponse.ok(Map.of("message", "产品/服务已停用"));
    }

    private void appendKeyword(StringBuilder sql, List<Object> params, String keyword, String... columns) {
        if (keyword == null || keyword.isBlank()) return;
        sql.append(" and (");
        String like = "%" + keyword.trim() + "%";
        for (int i = 0; i < columns.length; i++) {
            if (i > 0) sql.append(" or ");
            sql.append(columns[i]).append(" like ?");
            params.add(like);
        }
        sql.append(")");
    }

    private SupplierRef supplierRef(Map<String, Object> data) {
        Long id = longOrNull(data.get("supplierId"));
        String name = text(data, "supplierName");
        if (id != null) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("select supplier_name from biz_supplier where id=? and deleted=0", id);
            if (!rows.isEmpty()) name = String.valueOf(rows.get(0).get("supplier_name"));
        }
        return new SupplierRef(id, name);
    }

    private void syncSupplierName(Long id, String supplierName) {
        if (id == null || supplierName == null) return;
        jdbcTemplate.update("update biz_product_service set supplier_name=? where supplier_id=?", supplierName, id);
    }

    private Object required(Map<String, Object> data, String key, String message) {
        String value = text(data, key);
        if (value == null || value.isBlank()) throw new IllegalArgumentException(message);
        return value;
    }

    private Object val(Map<String, Object> data, String key, Object defaultValue) {
        Object value = data.get(key);
        if (value == null || String.valueOf(value).isBlank()) return defaultValue;
        return value;
    }

    private String text(Map<String, Object> data, String key) {
        Object value = data.get(key);
        if (value == null) return null;
        String text = String.valueOf(value).trim();
        return text.isBlank() ? null : text;
    }

    private double number(Object value) {
        if (value == null) return 0D;
        if (value instanceof Number number) return number.doubleValue();
        try {
            return Double.parseDouble(String.valueOf(value).replace(",", "").trim());
        } catch (Exception ignored) {
            return 0D;
        }
    }

    private Long longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.parseLong(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private record SupplierRef(Long id, String name) {}
}
