package com.yidong.icoa.service;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class QuotationPdfServiceTest {
    @Test
    void generatesReadableMultiPageChineseFormalQuotation() throws Exception {
        Path outputDir = Path.of("target", "test-output");
        Files.createDirectories(outputDir);
        Path seal = outputDir.resolve("quotation-seal.png");
        createSeal(seal);

        Map<String, Object> quote = new LinkedHashMap<>();
        quote.put("company_name", "西安亿动优创科技有限公司");
        quote.put("customer_name", "陕西示例质量技术服务有限公司");
        quote.put("contact_name", "张经理");
        quote.put("quote_no", "BJ20260714001");
        quote.put("quote_date", "2026-07-14");
        quote.put("valid_days", 30);
        quote.put("version_no", 2);
        quote.put("invoice_type", "普票");
        quote.put("seal_position_x", new BigDecimal("25.000"));
        quote.put("seal_position_y", new BigDecimal("28.000"));
        quote.put("payment_terms", "合同签订后一次性支付");
        quote.put("service_cycle", "合同生效后30个工作日内");
        quote.put("notes", "本报价包含需求调研、体系文件辅导、内审支持与整改闭环服务，超出约定范围的工作另行确认。");
        quote.put("subtotal", new BigDecimal("235849.06"));
        quote.put("tax_amount", new BigDecimal("14150.94"));
        quote.put("total_amount", new BigDecimal("250000.00"));

        List<Map<String, Object>> items = new ArrayList<>();
        for (int i = 1; i <= 26; i++) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("item_name", "第" + i + "阶段 ISO9001 质量管理体系咨询、过程诊断及改进闭环支持服务");
            item.put("quantity", 1);
            item.put("unit_name", "项");
            item.put("unit_price", new BigDecimal("9433.96"));
            item.put("amount", new BigDecimal("10000.00"));
            items.add(item);
        }
        Map<String, Object> company = Map.of(
                "invoice_title", "西安亿动优创科技有限公司",
                "invoice_tax_no", "91610100TEST202607",
                "invoice_address_phone", "西安市高新区示例路 029-88888888",
                "invoice_bank_account", "示例银行西安分行 6100000000000000"
        );

        Path pdf = outputDir.resolve("quotation-smoke.pdf");
        QuotationPdfService.GeneratedFile generated = new QuotationPdfService().generate(
                quote, items, company, seal, "系统管理员", pdf);

        assertTrue(Files.size(pdf) > 10_000);
        assertEquals(64, generated.sha256().length());
        try (PDDocument document = PDDocument.load(pdf.toFile())) {
            assertTrue(document.getNumberOfPages() >= 2, "长报价明细应自动分页");
            assertEquals("正式报价单 BJ20260714001", document.getDocumentInformation().getTitle());
            assertTrue(new PDFTextStripper().getText(document).contains("增值税普通发票"));
        }
    }

    private void createSeal(Path target) throws Exception {
        BufferedImage image = new BufferedImage(320, 320, BufferedImage.TYPE_INT_ARGB);
        Graphics2D graphics = image.createGraphics();
        graphics.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        graphics.setColor(new Color(204, 24, 24, 220));
        graphics.setStroke(new BasicStroke(12));
        graphics.drawOval(20, 20, 280, 280);
        graphics.drawOval(45, 45, 230, 230);
        graphics.drawLine(80, 160, 240, 160);
        graphics.drawLine(160, 80, 160, 240);
        graphics.dispose();
        ImageIO.write(image, "png", target.toFile());
    }
}

