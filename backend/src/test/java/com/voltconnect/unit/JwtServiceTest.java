package com.voltconnect.unit;

import com.voltconnect.config.AppProperties;
import com.voltconnect.security.JwtService;
import com.voltconnect.user.Role;
import com.voltconnect.user.RoleName;
import com.voltconnect.user.User;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private static final String SECRET = "test-secret-that-is-long-enough-for-hmac-sha-384-signing-0123456789";

    private static AppProperties props(String secret) {
        return new AppProperties(new AppProperties.Security(secret, 15, 7, List.of(), false, 20), null, null, null, null, null);
    }

    private static User user() {
        Role r = new Role();
        r.setName(RoleName.OPERATOR);
        User u = new User();
        u.setId(42L);
        u.setEmail("op@example.test");
        u.setOperatorId(7L);
        u.setRoles(Set.of(r));
        return u;
    }

    @Test
    void issuesAndParsesToken() {
        JwtService jwt = new JwtService(props(SECRET), Clock.systemUTC());
        var p = jwt.parse(jwt.issue(user())).orElseThrow();
        assertThat(p.id()).isEqualTo(42L);
        assertThat(p.roles()).containsExactly(RoleName.OPERATOR);
        assertThat(p.operatorId()).isEqualTo(7L);
    }

    @Test
    void rejectsExpiredTamperedAndForeignTokens() {
        Clock past = Clock.fixed(Instant.now().minusSeconds(3600), ZoneOffset.UTC);
        String expired = new JwtService(props(SECRET), past).issue(user());
        JwtService jwt = new JwtService(props(SECRET), Clock.systemUTC());
        assertThat(jwt.parse(expired)).isEmpty();

        String valid = jwt.issue(user());
        String tampered = valid.substring(0, valid.length() - 2) + (valid.endsWith("A") ? "BB" : "AA");
        assertThat(jwt.parse(tampered)).isEmpty();

        String foreign = new JwtService(props(SECRET + "-other"), Clock.systemUTC()).issue(user());
        assertThat(jwt.parse(foreign)).isEmpty();
        assertThat(jwt.parse("not-a-jwt")).isEmpty();
    }
}
