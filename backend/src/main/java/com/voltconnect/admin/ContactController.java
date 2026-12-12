package com.voltconnect.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequiredArgsConstructor
public class ContactController {
    private final JdbcTemplate jdbc;

    public record ContactRequest(@NotBlank @Size(max = 120) String name, @NotBlank @Email @Size(max = 160) String email,
                                 @NotBlank @Size(max = 160) String subject, @NotBlank @Size(max = 4000) String message) {}

    @PostMapping("/api/v1/contact")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> submit(@Valid @RequestBody ContactRequest req) {
        jdbc.update("insert into contact_messages(name, email, subject, message) values (?,?,?,?)",
                req.name().trim(), req.email().trim(), req.subject().trim(), req.message().trim());
        return Map.of("message", "Съобщението е изпратено успешно.");
    }

    public record ContactMessage(Long id, String name, String email, String subject, String message, java.time.OffsetDateTime createdAt) {}

    @GetMapping("/api/v1/admin/contact-messages")
    public java.util.List<ContactMessage> list() {
        return jdbc.query("select * from contact_messages order by created_at desc limit 200", (rs, i) -> new ContactMessage(rs.getLong("id"),
                rs.getString("name"), rs.getString("email"), rs.getString("subject"), rs.getString("message"),
                rs.getObject("created_at", java.time.OffsetDateTime.class)));
    }
}
