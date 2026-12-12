package com.voltconnect.notification;

import com.voltconnect.common.ApiException;
import com.voltconnect.common.PageResponse;
import com.voltconnect.notification.NotificationService.NotificationDto;
import com.voltconnect.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
public class NotificationController {
    private final NotificationRepository repository;

    @GetMapping
    public PageResponse<NotificationDto> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(repository.findByUserIdOrderByCreatedAtDesc(CurrentUser.get().id(), PageRequest.of(page, Math.min(size, 100))),
                NotificationService::toDto);
    }

    @GetMapping("/unread-count")
    public Map<String, Long> unread() {
        return Map.of("count", repository.countByUserIdAndReadFalse(CurrentUser.get().id()));
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void markRead(@PathVariable Long id) {
        Notification n = repository.findById(id).filter(x -> x.getUserId().equals(CurrentUser.get().id()))
                .orElseThrow(() -> ApiException.notFound("Известие"));
        n.setRead(true);
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void markAllRead() {
        repository.markAllRead(CurrentUser.get().id());
    }
}
