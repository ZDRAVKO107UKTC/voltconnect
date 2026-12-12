package com.voltconnect.payment;

import com.lowagie.text.*;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.voltconnect.session.ChargingSession;
import com.voltconnect.tariff.PricingService;
import com.voltconnect.user.User;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.time.Duration;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

/** Generates PDF receipts and simple PDF reports with a Cyrillic-capable font. */
@Slf4j
@Service
public class ReceiptPdfService {
    private static final List<String> FONT_CANDIDATES = List.of(
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/ttf-dejavu/DejaVuSans.ttf", "C:/Windows/Fonts/arial.ttf");
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm").withZone(ZoneId.of("Europe/Sofia"));
    private final BaseFont baseFont;

    public ReceiptPdfService() {
        BaseFont bf = null;
        for (String path : FONT_CANDIDATES) {
            if (new File(path).exists()) {
                try {
                    bf = BaseFont.createFont(path, BaseFont.IDENTITY_H, BaseFont.EMBEDDED);
                    break;
                } catch (Exception e) {
                    log.warn("Cannot load font {}: {}", path, e.getMessage());
                }
            }
        }
        if (bf == null) {
            log.warn("No Cyrillic TTF font found - PDFs will use Helvetica with transliteration");
        }
        this.baseFont = bf;
    }

    public Font font(float size, boolean bold) {
        if (baseFont == null) {
            return FontFactory.getFont(bold ? FontFactory.HELVETICA_BOLD : FontFactory.HELVETICA, size);
        }
        Font f = new Font(baseFont, size);
        if (bold) {
            f.setStyle(Font.BOLD);
        }
        return f;
    }

    public String text(String s) {
        return baseFont == null ? Transliterator.toLatin(s) : s;
    }

    public byte[] receipt(Payment p, Invoice inv, ChargingSession s, User u, PricingService.CostBreakdown cost) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 48, 48, 48, 48);
        PdfWriter.getInstance(doc, out);
        doc.open();
        doc.add(new Paragraph(text("VoltConnect"), font(22, true)));
        doc.add(new Paragraph(text("Разписка за зареждане (ДЕМОНСТРАЦИОНЕН РЕЖИМ - не е реален финансов документ)"), font(10, false)));
        doc.add(Chunk.NEWLINE);
        PdfPTable t = new PdfPTable(2);
        t.setWidthPercentage(100);
        row(t, "Номер", inv == null ? "-" : inv.getInvoiceNumber());
        row(t, "Дата", FMT.format(inv == null ? p.getCreatedAt() : inv.getIssuedAt()));
        row(t, "Клиент", u.fullName() + " (" + u.getEmail() + ")");
        row(t, "Станция", s.getStation().getName());
        row(t, "Адрес", s.getStation().getAddress() + ", " + s.getStation().getCity());
        row(t, "Конектор", "#" + s.getConnector().getConnectorNumber() + " " + s.getConnector().getConnectorType().getName());
        row(t, "Транзакция", String.valueOf(s.getTransactionId()));
        row(t, "Начало", FMT.format(s.getStartTime()));
        row(t, "Край", s.getEndTime() == null ? "-" : FMT.format(s.getEndTime()));
        row(t, "Продължителност", s.getEndTime() == null ? "-" : Duration.between(s.getStartTime(), s.getEndTime()).toMinutes() + " мин.");
        row(t, "Енергия", s.getEnergyKwh() + " kWh");
        row(t, "Тарифа", s.getTariffSnapshot() == null ? "-" : s.getTariffSnapshot().getName());
        if (cost != null) {
            row(t, "Цена за kWh", cost.energyPricePerKwh() + " " + cost.currency() + (cost.nightRate() ? " (нощна)" : ""));
            row(t, "Начална такса", cost.startFee() + " " + cost.currency());
            row(t, "Енергия", cost.energyCost() + " " + cost.currency());
            row(t, "Време", cost.timeCost() + " " + cost.currency());
            row(t, "Такса престой", cost.idleCost() + " " + cost.currency() + " (" + cost.idleMinutes() + " мин.)");
        }
        if (s.getDiscountAmount() != null && s.getDiscountAmount().signum() > 0) {
            row(t, "Отстъпка", "-" + s.getDiscountAmount() + " " + p.getCurrency());
        }
        if (inv != null) {
            row(t, "Без ДДС", inv.getNetAmount() + " " + p.getCurrency());
            row(t, "ДДС", inv.getVatAmount() + " " + p.getCurrency());
        }
        PdfPCell label = new PdfPCell(new Phrase(text("ОБЩО"), font(12, true)));
        PdfPCell value = new PdfPCell(new Phrase(p.getAmount() + " " + p.getCurrency(), font(12, true)));
        label.setBackgroundColor(new Color(220, 252, 231));
        value.setBackgroundColor(new Color(220, 252, 231));
        t.addCell(label);
        t.addCell(value);
        doc.add(t);
        doc.add(Chunk.NEWLINE);
        doc.add(new Paragraph(text("Статус на плащането: " + p.getStatus() + " | Доставчик: " + p.getProvider()), font(9, false)));
        doc.close();
        return out.toByteArray();
    }

    private void row(PdfPTable t, String k, String v) {
        t.addCell(new Phrase(text(k), font(10, true)));
        t.addCell(new Phrase(text(v == null ? "-" : v), font(10, false)));
    }

    /** Minimal Bulgarian Cyrillic to Latin transliteration (Streamlined System) used only when no TTF font exists. */
    static final class Transliterator {
        private static final String CYR = "абвгдежзийклмнопрстуфхцчшщъьюяАБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЬЮЯ";
        private static final String[] LAT = {"a", "b", "v", "g", "d", "e", "zh", "z", "i", "y", "k", "l", "m", "n", "o", "p", "r",
                "s", "t", "u", "f", "h", "ts", "ch", "sh", "sht", "a", "y", "yu", "ya", "A", "B", "V", "G", "D", "E", "Zh", "Z", "I",
                "Y", "K", "L", "M", "N", "O", "P", "R", "S", "T", "U", "F", "H", "Ts", "Ch", "Sh", "Sht", "A", "Y", "Yu", "Ya"};

        static String toLatin(String s) {
            if (s == null) {
                return null;
            }
            StringBuilder sb = new StringBuilder();
            for (char c : s.toCharArray()) {
                int i = CYR.indexOf(c);
                sb.append(i >= 0 ? LAT[i] : String.valueOf(c));
            }
            return sb.toString();
        }
    }
}
