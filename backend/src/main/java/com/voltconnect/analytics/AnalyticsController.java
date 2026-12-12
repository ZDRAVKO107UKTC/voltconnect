package com.voltconnect.analytics;

import com.lowagie.text.Document;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.voltconnect.analytics.AnalyticsService.*;
import com.voltconnect.payment.ReceiptPdfService;
import com.voltconnect.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/v1/analytics")
@PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
@RequiredArgsConstructor
public class AnalyticsController {
    private final AnalyticsService service;
    private final ReceiptPdfService pdf;

    private AnalyticsFilter filter(LocalDate from, LocalDate to, String city, Long operatorId, Long stationId) {
        return AnalyticsFilter.of(CurrentUser.get(), from, to, city, operatorId, stationId);
    }

    @GetMapping("/overview")
    public Overview overview(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                             @RequestParam(required = false) String city, @RequestParam(required = false) Long operatorId,
                             @RequestParam(required = false) Long stationId) {
        return service.overview(filter(from, to, city, operatorId, stationId));
    }

    @GetMapping("/timeline")
    public List<TimePoint> timeline(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                    @RequestParam(required = false) String city, @RequestParam(required = false) Long operatorId,
                                    @RequestParam(required = false) Long stationId, @RequestParam(defaultValue = "day") String granularity) {
        return service.timeline(filter(from, to, city, operatorId, stationId), granularity);
    }

    @GetMapping("/hourly")
    public List<HourPoint> hourly(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                  @RequestParam(required = false) String city, @RequestParam(required = false) Long operatorId,
                                  @RequestParam(required = false) Long stationId) {
        return service.hourlyLoad(filter(from, to, city, operatorId, stationId));
    }

    @GetMapping("/stations")
    public List<StationStat> stations(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                      @RequestParam(required = false) String city, @RequestParam(required = false) Long operatorId,
                                      @RequestParam(required = false) Long stationId, @RequestParam(defaultValue = "10") int limit) {
        return service.stations(filter(from, to, city, operatorId, stationId), limit);
    }

    @GetMapping("/connector-types")
    public List<TypeStat> types(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                @RequestParam(required = false) String city, @RequestParam(required = false) Long operatorId,
                                @RequestParam(required = false) Long stationId) {
        return service.connectorTypes(filter(from, to, city, operatorId, stationId));
    }

    @GetMapping("/faults")
    public List<FaultPoint> faults(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                   @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                   @RequestParam(required = false) String city, @RequestParam(required = false) Long operatorId,
                                   @RequestParam(required = false) Long stationId, @RequestParam(defaultValue = "month") String granularity) {
        return service.faults(filter(from, to, city, operatorId, stationId), granularity);
    }

    @GetMapping("/efficiency")
    public List<EfficiencyPoint> efficiency(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                            @RequestParam(required = false) String city, @RequestParam(required = false) Long operatorId,
                                            @RequestParam(required = false) Long stationId) {
        return service.efficiency(filter(from, to, city, operatorId, stationId));
    }

    /** report: revenue (daily timeline) | stations (per-station statistics). format: csv | pdf. */
    @GetMapping("/export")
    public ResponseEntity<byte[]> export(@RequestParam(defaultValue = "revenue") String report, @RequestParam(defaultValue = "csv") String format,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                         @RequestParam(required = false) String city, @RequestParam(required = false) Long operatorId,
                                         @RequestParam(required = false) Long stationId) {
        AnalyticsFilter f = filter(from, to, city, operatorId, stationId);
        List<String> header;
        List<List<String>> rows = new ArrayList<>();
        String title;
        if ("stations".equals(report)) {
            title = "Статистика по станции";
            header = List.of("ID", "Станция", "Град", "Сесии", "Енергия kWh", "Приходи EUR", "Натоварване %");
            service.stations(f, 500).forEach(s -> rows.add(List.of(String.valueOf(s.stationId()), s.name(), s.city(),
                    String.valueOf(s.sessions()), s.energyKwh().toPlainString(), s.revenue().toPlainString(), s.utilizationPercent().toPlainString())));
        } else {
            title = "Приходи по дни";
            header = List.of("Дата", "Сесии", "Енергия kWh", "Приходи EUR");
            service.timeline(f, "day").forEach(t -> rows.add(List.of(t.period(), String.valueOf(t.sessions()),
                    t.energyKwh().toPlainString(), t.revenue().toPlainString())));
        }
        String base = "voltconnect-" + report + "-" + f.from() + "_" + f.to();
        if ("pdf".equals(format)) {
            return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + base + ".pdf\"")
                    .contentType(MediaType.APPLICATION_PDF).body(pdfTable(title + " (" + f.from() + " - " + f.to() + ")", header, rows));
        }
        StringBuilder csv = new StringBuilder("﻿");
        csv.append(String.join(";", header)).append("\n");
        rows.forEach(r -> csv.append(String.join(";", r.stream().map(AnalyticsController::csvCell).toList())).append("\n"));
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + base + ".csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8)).body(csv.toString().getBytes(StandardCharsets.UTF_8));
    }

    /** Quotes cells and neutralises spreadsheet formula injection. */
    static String csvCell(String v) {
        String s = v == null ? "" : v;
        if (!s.isEmpty() && "=+-@".indexOf(s.charAt(0)) >= 0 && !s.matches("-?\\d+(\\.\\d+)?")) {
            s = "'" + s;
        }
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }

    private byte[] pdfTable(String title, List<String> header, List<List<String>> rows) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4.rotate(), 36, 36, 36, 36);
        PdfWriter.getInstance(doc, out);
        doc.open();
        doc.add(new Paragraph(pdf.text("VoltConnect - " + title), pdf.font(16, true)));
        doc.add(new Paragraph(" "));
        PdfPTable t = new PdfPTable(header.size());
        t.setWidthPercentage(100);
        header.forEach(h -> t.addCell(new Phrase(pdf.text(h), pdf.font(9, true))));
        rows.forEach(r -> r.forEach(c -> t.addCell(new Phrase(pdf.text(c), pdf.font(8, false)))));
        doc.add(t);
        doc.close();
        return out.toByteArray();
    }
}
