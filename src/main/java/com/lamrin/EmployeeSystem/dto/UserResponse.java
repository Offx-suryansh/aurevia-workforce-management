package com.lamrin.EmployeeSystem.dto;

import com.lamrin.EmployeeSystem.entity.AppUser;
import com.lamrin.EmployeeSystem.entity.Role;

import java.time.Instant;

public record UserResponse(
        Long id,
        String username,
        String fullName,
        String email,
        Role role,
        boolean active,
        Instant createdAt
) {
    public static UserResponse from(AppUser user) {
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.isActive(),
                user.getCreatedAt()
        );
    }
}
