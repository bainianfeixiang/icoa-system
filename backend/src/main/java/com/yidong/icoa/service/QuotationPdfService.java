package com.yidong.icoa.service;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

@Service
public class QuotationPdfService {
    private static final float PAGE_WIDTH = PDRectangle.A4.getWidth();
    private static final float MARGIN = 47.5f;
    private static final float CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
    private static final Color NAVY = new Color(20, 32, 51);
    private static final Color BLUE = new Color(47, 128, 237);
    private static final Color MUTED = new Color(100, 116, 139);
    private static final Color BORDER = new Color(214, 224, 235);
    private static final Color HEADER = new Color(244, 248, 253);

    public GeneratedFile generate(Map<String, Object> quote,
                                  List<Map<String, Object>> items,
                                  Map<String, Object> company,
                                  Path sealPath,
                                  String approverName,
                                  Path target) throws Exception {
        Files.createDirectories(target.getParent());
        Path temporary = target.resolveSibling(target.getFileName() + ".tmp");
        Files.deleteIfExists(temporary);
        try (PDDocument document = new PDDocument();
             InputStream fontStream = new ClassPathResource("fonts/NotoSansSC-VF.ttf").getInputStream()) {
            PDType0Font font = PDType0Font.load(document, fontStream, true);
            Writer writer = new Writer(document, font);
            writer.newPage();
            drawHeader(writer, quote);
            drawMetadata(writer, quote);
            drawItems(writer, items);
            drawTotals(writer, quote);
            drawTerms(writer, quote, company);
            drawApproval(writer, quote, approverName);
            drawSeal(writer, sealPath, quote);
            writer.closeCurrent();
            writer.addFooters(text(quote, "quote_no"));
            document.getDocumentInformation().setTitle("正式报价单 " + text(quote, "quote_no"));
            document.getDocumentInformation().setAuthor(text(quote, "company_name"));
            document.getDocumentInformation().setSubject("客户报价正式文件");
            document.save(temporary.toFile());
        } catch (Exception error) {
            Files.deleteIfExists(temporary);
            throw error;
        }
        try {
            Files.move(temporary, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException ignored) {
            Files.move(temporary, target, StandardCopyOption.REPLACE_EXISTING);
        }
        String sha256 = sha256(target);
        return new GeneratedFile(target, sha256, Files.size(target));
    }

    private void drawHeader(Writer w, Map<String, Object> quote) throws Exception {
        w.center(text(quote, "company_name"), 12, NAVY);
        w.move(27);
        w.center("报 价 单", 24, NAVY);
        w.move(23);
        w.center("QUOTATION", 10, MUTED);
        w.move(25);
        w.line(MARGIN, w.y, PAGE_WIDTH - MARGIN, w.y, BLUE, 1.4f);
        w.move(16);
    }

    private void drawMetadata(Writer w, Map<String, Object> quote) throws Exception {
        float y = w.y;
        w.text("客户：" + fallback(text(quote, "customer_name"), "-"), 11, MARGIN, y, NAVY);
        w.text("编号：" + fallback(text(quote, "quote_no"), "-"), 11, 320, y, NAVY);
        y -= 20;
        w.text("联系人：" + fallback(text(quote, "contact_name"), "-"), 11, MARGIN, y, NAVY);
        w.text("日期：" + fallback(text(quote, "quote_date"), "-"), 11, 320, y, NAVY);
        y -= 20;
        w.text("有效期：" + text(quote, "valid_days") + "天", 11, MARGIN, y, NAVY);
        w.text("版本：V" + fallback(text(quote, "version_no"), "1"), 11, 320, y, NAVY);
        w.y = y - 20;
    }

    private void drawItems(Writer w, List<Map<String, Object>> items) throws Exception {
        float[] widths = {205, 52, 48, 95, 100};
        drawTableHeader(w, widths);
        int index = 0;
        for (Map<String, Object> item : items) {
            List<String> names = w.wrap(fallback(text(item, "item_name"), "-"), widths[0] - 12, 10);
            float height = Math.max(30, 12 + names.size() * 14);
            if (w.y - height < 92) {
                w.newPage();
                w.text("报价明细（续）", 13, MARGIN, w.y, NAVY);
                w.move(20);
                drawTableHeader(w, widths);
            }
            float top = w.y;
            float x = MARGIN;
            String[] values = {
                    String.join("\n", names),
                    decimal(item.get("quantity")).stripTrailingZeros().toPlainString(),
                    fallback(text(item, "unit_name"), "项"),
                    money(item.get("unit_price")),
                    money(item.get("amount"))
            };
            for (int column = 0; column < widths.length; column++) {
                w.rect(x, top - height, widths[column], height, Color.WHITE, BORDER);
                if (column == 0) {
                    float lineY = top - 17;
                    for (int lineIndex = 0; lineIndex < names.size(); lineIndex++) {
                        String prefix = lineIndex == 0 ? (index + 1) + ". " : "   ";
                        w.text(prefix + names.get(lineIndex), 10, x + 6, lineY, NAVY);
                        lineY -= 14;
                    }
                } else {
                    w.text(values[column], 10, x + 6, top - height / 2 - 4, NAVY);
                }
                x += widths[column];
            }
            w.y = top - height;
            index++;
        }
        w.move(18);
    }

    private void drawTableHeader(Writer w, float[] widths) throws Exception {
        String[] labels = {"服务项目", "数量", "单位", "单价", "含税金额"};
        float height = 28;
        float x = MARGIN;
        for (int i = 0; i < widths.length; i++) {
            w.rect(x, w.y - height, widths[i], height, HEADER, BORDER);
            w.text(labels[i], 10, x + 6, w.y - 18, NAVY);
            x += widths[i];
        }
        w.y -= height;
    }

    private void drawTotals(Writer w, Map<String, Object> quote) throws Exception {
        w.ensure(78);
        float x = 330;
        w.text("未税金额：" + money(quote.get("subtotal")), 10, x, w.y, MUTED);
        w.move(18);
        w.text("税额：" + money(quote.get("tax_amount")), 10, x, w.y, MUTED);
        w.move(22);
        w.text("报价总计：" + money(quote.get("total_amount")) + " 元", 15, x, w.y, NAVY);
        w.move(24);
        w.line(MARGIN, w.y, PAGE_WIDTH - MARGIN, w.y, BORDER, 1);
        w.move(18);
    }

    private void drawTerms(Writer w, Map<String, Object> quote, Map<String, Object> company) throws Exception {
        // Keep terms, approval metadata and seal together instead of leaving a fragmented tail page.
        w.ensure(380);
        w.text("商务条款与审批", 13, MARGIN, w.y, NAVY);
        w.move(22);
        List<String[]> rows = List.of(
                new String[]{"付款方式", fallback(text(quote, "payment_terms"), "-")},
                new String[]{"服务周期", fallback(text(quote, "service_cycle"), "-")},
                new String[]{"发票类型", invoiceTypeLabel(text(quote, "invoice_type"))},
                new String[]{"报价说明", fallback(text(quote, "notes"), "-")},
                new String[]{"开票信息", fallback(text(company, "invoice_title"), text(quote, "company_name"))},
                new String[]{"税号", fallback(text(company, "invoice_tax_no"), "-")},
                new String[]{"地址电话", fallback(text(company, "invoice_address_phone"), "-")},
                new String[]{"开户账号", fallback(text(company, "invoice_bank_account"), "-")}
        );
        for (String[] row : rows) {
            List<String> lines = w.wrap(row[0] + "：" + row[1], CONTENT_WIDTH, 10);
            w.ensure(lines.size() * 15 + 8);
            for (String line : lines) {
                w.text(line, 10, MARGIN, w.y, NAVY);
                w.move(15);
            }
            w.move(3);
        }
    }

    private void drawApproval(Writer w, Map<String, Object> quote, String approverName) throws Exception {
        w.ensure(72);
        w.move(8);
        w.line(MARGIN, w.y, PAGE_WIDTH - MARGIN, w.y, BORDER, 1);
        w.move(18);
        w.text("审批人：" + fallback(approverName, "-"), 9, MARGIN, w.y, MUTED);
        w.text("生成时间：" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")), 9, 315, w.y, MUTED);
        w.move(18);
        w.text("本文件由系统审批后生成，报价编号及文件校验值可用于真实性核验。", 9, MARGIN, w.y, MUTED);
        w.move(16);
    }

    private void drawSeal(Writer w, Path sealPath, Map<String, Object> quote) throws Exception {
        w.ensure(112);
        if (sealPath != null && Files.isRegularFile(sealPath)) {
            PDImageXObject seal = PDImageXObject.createFromFileByContent(sealPath.toFile(), w.document);
            float ratio = Math.min(96f / seal.getWidth(), 96f / seal.getHeight());
            float width = seal.getWidth() * ratio;
            float height = seal.getHeight() * ratio;
            float xRatio = clamp(decimal(quote.get("seal_position_x")).floatValue() / 100f, .08f, .92f);
            float yRatio = clamp(decimal(quote.get("seal_position_y")).floatValue() / 100f, .08f, .92f);
            float printableHeight = PDRectangle.A4.getHeight() - MARGIN * 2;
            float x = MARGIN + CONTENT_WIDTH * xRatio - width / 2;
            float y = PDRectangle.A4.getHeight() - MARGIN - printableHeight * yRatio - height / 2;
            w.stream.drawImage(seal, x, y, width, height);
        } else {
            w.text("（电子印章不可用）", 10, PAGE_WIDTH - MARGIN - 120, w.y - 40, MUTED);
            w.y -= 70;
        }
    }

    private static String money(Object value) {
        return decimal(value).setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    private static BigDecimal decimal(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return BigDecimal.ZERO;
        return new BigDecimal(String.valueOf(value));
    }

    private static String text(Map<String, Object> source, String key) {
        Object value = source == null ? null : source.get(key);
        return value == null ? "" : String.valueOf(value).trim();
    }

    private static String fallback(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private static String invoiceTypeLabel(String value) {
        return "专票".equals(value) ? "增值税专用发票" : "普票".equals(value) ? "增值税普通发票" : "未指定";
    }

    private static float clamp(float value, float min, float max) {
        return Math.max(min, Math.min(max, value));
    }

    private static String sha256(Path path) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream input = Files.newInputStream(path)) {
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) >= 0) digest.update(buffer, 0, read);
        }
        return HexFormat.of().formatHex(digest.digest());
    }

    public record GeneratedFile(Path path, String sha256, long size) {}

    private static final class Writer {
        private final PDDocument document;
        private final PDType0Font font;
        private PDPage page;
        private PDPageContentStream stream;
        private float y;

        private Writer(PDDocument document, PDType0Font font) {
            this.document = document;
            this.font = font;
        }

        private void newPage() throws Exception {
            closeCurrent();
            page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            stream = new PDPageContentStream(document, page);
            y = PDRectangle.A4.getHeight() - MARGIN;
        }

        private void closeCurrent() throws Exception {
            if (stream != null) {
                stream.close();
                stream = null;
            }
        }

        private void addFooters(String quoteNo) throws Exception {
            int total = document.getNumberOfPages();
            for (int i = 0; i < total; i++) {
                PDPage target = document.getPage(i);
                try (PDPageContentStream footer = new PDPageContentStream(
                        document, target, PDPageContentStream.AppendMode.APPEND, true, true)) {
                    footer.beginText();
                    footer.setFont(font, 8);
                    footer.setNonStrokingColor(MUTED);
                    footer.newLineAtOffset(MARGIN, 30);
                    footer.showText("正式报价文件  " + quoteNo + "  |  第 " + (i + 1) + " / " + total + " 页");
                    footer.endText();
                }
            }
        }

        private void ensure(float height) throws Exception {
            if (y - height < 62) newPage();
        }

        private void move(float amount) { y -= amount; }

        private void center(String value, float size, Color color) throws Exception {
            float width = width(value, size);
            text(value, size, (PAGE_WIDTH - width) / 2, y, color);
        }

        private void text(String value, float size, float x, float baseline, Color color) throws Exception {
            String safe = value == null ? "" : value.replaceAll("[\\p{Cntrl}&&[^\\n\\t]]", "");
            if (safe.contains("\n")) {
                float lineY = baseline;
                for (String line : safe.split("\\n", -1)) {
                    text(line, size, x, lineY, color);
                    lineY -= size + 4;
                }
                return;
            }
            stream.beginText();
            stream.setFont(font, size);
            stream.setNonStrokingColor(color);
            stream.newLineAtOffset(x, baseline);
            stream.showText(safe);
            stream.endText();
        }

        private float width(String value, float size) throws Exception {
            return font.getStringWidth(value == null ? "" : value) / 1000f * size;
        }

        private List<String> wrap(String value, float maxWidth, float size) throws Exception {
            String text = fallback(value, "-");
            List<String> lines = new ArrayList<>();
            StringBuilder current = new StringBuilder();
            for (int offset = 0; offset < text.length();) {
                int codePoint = text.codePointAt(offset);
                String character = new String(Character.toChars(codePoint));
                if (codePoint == '\n') {
                    lines.add(current.length() == 0 ? " " : current.toString());
                    current.setLength(0);
                } else if (width(current + character, size) > maxWidth && current.length() > 0) {
                    lines.add(current.toString());
                    current.setLength(0);
                    current.append(character);
                } else {
                    current.append(character);
                }
                offset += Character.charCount(codePoint);
            }
            if (current.length() > 0) lines.add(current.toString());
            if (lines.isEmpty()) lines.add("-");
            return lines;
        }

        private void line(float x1, float y1, float x2, float y2, Color color, float lineWidth) throws Exception {
            stream.setStrokingColor(color);
            stream.setLineWidth(lineWidth);
            stream.moveTo(x1, y1);
            stream.lineTo(x2, y2);
            stream.stroke();
        }

        private void rect(float x, float y, float width, float height, Color fill, Color stroke) throws Exception {
            stream.setNonStrokingColor(fill);
            stream.addRect(x, y, width, height);
            stream.fill();
            stream.setStrokingColor(stroke);
            stream.setLineWidth(.7f);
            stream.addRect(x, y, width, height);
            stream.stroke();
        }
    }
}
