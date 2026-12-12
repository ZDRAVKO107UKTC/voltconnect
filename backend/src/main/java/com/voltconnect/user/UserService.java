package com.voltconnect.user;

import com.voltconnect.audit.AuditService;
import com.voltconnect.common.ApiException;
import com.voltconnect.common.PageResponse;
import com.voltconnect.security.UserPrincipal;
import com.voltconnect.user.UserDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {
    private final UserRepository users;
    private final RoleRepository roles;
    private final OperatorRepository operators;
    private final AuditService audit;

    public User require(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("Потребител"));
    }

    @Transactional(readOnly = true)
    public UserDto me(UserPrincipal p) {
        return UserDtos.toDto(require(p.id()));
    }

    @Transactional
    public UserDto updateProfile(UserPrincipal p, UpdateProfileRequest req) {
        User u = require(p.id());
        u.setFirstName(req.firstName().trim());
        u.setLastName(req.lastName().trim());
        u.setPhone(req.phone());
        if (req.locale() != null) {
            u.setLocale(req.locale());
        }
        return UserDtos.toDto(u);
    }

    @Transactional(readOnly = true)
    public PageResponse<UserDto> search(String q, RoleName role, int page, int size) {
        boolean any = q == null || q.isBlank();
        var p = users.search(any, any ? "%" : "%" + q.trim().toLowerCase() + "%", role,
                PageRequest.of(page, Math.min(size, 100), Sort.by("id")));
        return PageResponse.of(p, UserDtos::toDto);
    }

    @Transactional
    public UserDto adminUpdate(Long id, AdminUpdateUserRequest req, UserPrincipal actor) {
        User u = require(id);
        if (u.getId().equals(actor.id()) && (!req.enabled() || !req.roles().contains(RoleName.ADMIN))) {
            throw ApiException.badRequest("SELF_LOCKOUT", "Не можете да премахнете собствените си администраторски права");
        }
        if (req.roles().contains(RoleName.OPERATOR) && req.operatorId() == null) {
            throw ApiException.badRequest("OPERATOR_REQUIRED", "Потребител с роля OPERATOR трябва да е свързан с оператор");
        }
        if (req.operatorId() != null && !operators.existsById(req.operatorId())) {
            throw ApiException.notFound("Оператор");
        }
        var newRoles = new HashSet<Role>();
        req.roles().forEach(r -> newRoles.add(roles.findByName(r).orElseThrow()));
        u.setRoles(newRoles);
        u.setEnabled(req.enabled());
        u.setOperatorId(req.operatorId());
        audit.log("USER_UPDATED", "USER", id, "roles=" + req.roles() + ", enabled=" + req.enabled() + ", operatorId=" + req.operatorId());
        return UserDtos.toDto(u);
    }

    @Transactional(readOnly = true)
    public List<OperatorDto> operators() {
        return operators.findAll(Sort.by("name")).stream().map(UserDtos::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<UserDto> technicians() {
        return users.findAllByRole(RoleName.TECHNICIAN).stream().map(UserDtos::toDto).toList();
    }
}
