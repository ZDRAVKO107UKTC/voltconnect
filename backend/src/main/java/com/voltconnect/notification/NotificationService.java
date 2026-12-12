package com.voltconnect.notification;

import com.voltconnect.realtime.RealtimePublisher;
import com.voltconnect.user.RoleName;
import com.voltconnect.user.User;
import com.voltconnect.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class NotificationService {
    private final NotificationRepository repository;
    private final UserRepository users;
    private final RealtimePublisher realtime;

    public record NotificationDto(Long id, String type, String title, String message, String link, boolean read, Instant createdAt) {}

    public static NotificationDto toDto(Notification n) {
        return new NotificationDto(n.getId(), n.getType(), n.getTitle(), n.getMessage(), n.getLink(), n.isRead(), n.getCreatedAt());
    }

    @Transactional
    public void notify(Long userId, String type, String title, String message, String link) {
        if (userId == null) {
            return;
        }
        Notification n = new Notification();
        n.setUserId(userId);
        n.setType(type);
        n.setTitle(title.length() > 160 ? title.substring(0, 160) : title);
        n.setMessage(message.length() > 600 ? message.substring(0, 600) : message);
        n.setLink(link);
        repository.save(n);
        realtime.toUser(userId, "notification", toDto(n));
    }

    @Transactional
    public void notifyAll(Collection<Long> userIds, String type, String title, String message, String link) {
        userIds.forEach(id -> notify(id, type, title, message, link));
    }

    /** Admins, the station's operator staff and technicians - the people who react to station faults. */
    @Transactional(readOnly = true)
    public Set<Long> stationStaff(Long operatorId, boolean includeTechnicians) {
        Set<Long> ids = new LinkedHashSet<>();
        users.findAllByRole(RoleName.ADMIN).forEach(u -> ids.add(u.getId()));
        if (operatorId != null) {
            users.findOperatorsOf(operatorId).stream().map(User::getId).forEach(ids::add);
        }
        if (includeTechnicians) {
            users.findAllByRole(RoleName.TECHNICIAN).forEach(u -> ids.add(u.getId()));
        }
        return ids;
    }
}
