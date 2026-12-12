package com.voltconnect.security;

import com.voltconnect.user.RoleName;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.Collection;
import java.util.Set;

/** Authenticated caller, reconstructed from the JWT on every request (no DB lookup). */
public record UserPrincipal(Long id, String email, Set<RoleName> roles, Long operatorId) {

    public boolean has(RoleName role) {
        return roles.contains(role);
    }

    public boolean isAdmin() {
        return has(RoleName.ADMIN);
    }

    /** Staff members may see resources that belong to other users. */
    public boolean isStaff() {
        return has(RoleName.ADMIN) || has(RoleName.OPERATOR) || has(RoleName.TECHNICIAN);
    }

    public Collection<? extends GrantedAuthority> authorities() {
        return roles.stream().map(r -> new SimpleGrantedAuthority("ROLE_" + r.name())).toList();
    }
}
