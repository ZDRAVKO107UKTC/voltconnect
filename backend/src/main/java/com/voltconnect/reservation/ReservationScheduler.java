package com.voltconnect.reservation;

import com.voltconnect.common.ApiException;
import com.voltconnect.config.AppProperties;
import com.voltconnect.notification.NotificationService;
import com.voltconnect.ocpp.OcppCommandService;
import com.voltconnect.station.ChargingStation;
import com.voltconnect.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/** Reminders, activation (ReserveNow towards the charge point) and automatic expiry of reservations. */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReservationScheduler {
    private final ReservationRepository reservations;
    private final NotificationService notifications;
    private final OcppCommandService ocpp;
    private final UserRepository users;
    private final AppProperties props;
    private final Clock clock;

    @Scheduled(fixedDelayString = "PT30S", initialDelayString = "PT20S")
    @Transactional
    public void tick() {
        Instant now = clock.instant();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd.MM HH:mm").withZone(ZoneId.of(props.pricing().timezone()));

        for (Reservation r : reservations.findNeedingReminder(now, now.plus(Duration.ofMinutes(props.reservations().reminderMinutesBefore())))) {
            r.setReminderSent(true);
            notifications.notify(r.getUserId(), "RESERVATION_REMINDER", "Предстояща резервация",
                    "Резервацията ви на " + r.getConnector().getStation().getName() + " започва в " + fmt.format(r.getStartTime()) + ".",
                    "/reservations");
        }

        for (Reservation r : reservations.findToActivate(now)) {
            if (!r.getEndTime().isAfter(now)) {
                continue; // handled by expiry below
            }
            r.setStatus(ReservationStatus.ACTIVE);
            ChargingStation s = r.getConnector().getStation();
            if (ocpp.isConnected(s) && s.supports("Reservation")) {
                String idTag = users.findById(r.getUserId()).map(u -> u.getIdTag()).orElse(null);
                try {
                    ocpp.reserveNow(s, r.getConnector().getConnectorNumber(), r.getEndTime(), idTag, r.getId());
                    r.setOcppSent(true);
                } catch (ApiException e) {
                    log.info("ReserveNow for reservation {} not sent: {}", r.getId(), e.getMessage());
                }
            }
        }

        for (Reservation r : reservations.findToExpire(now)) {
            r.setStatus(ReservationStatus.EXPIRED);
            notifications.notify(r.getUserId(), "RESERVATION_EXPIRED", "Резервацията изтече",
                    "Резервацията ви на " + r.getConnector().getStation().getName() + " изтече без да бъде използвана.", "/reservations");
        }
    }
}
