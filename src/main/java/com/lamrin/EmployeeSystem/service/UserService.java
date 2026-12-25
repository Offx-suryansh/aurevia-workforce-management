package com.lamrin.EmployeeSystem.service;

import com.lamrin.EmployeeSystem.dto.ChangePasswordRequest;
import com.lamrin.EmployeeSystem.dto.CreateUserRequest;
import com.lamrin.EmployeeSystem.dto.UserResponse;
import com.lamrin.EmployeeSystem.entity.AppUser;
import com.lamrin.EmployeeSystem.entity.Role;
import com.lamrin.EmployeeSystem.repository.AppUserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;

@Service
public class UserService {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(AppUserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listAll() {
        return userRepository.findAll().stream()
                .map(UserResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public UserResponse findByUsername(String username) {
        AppUser user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new NoSuchElementException("User not found"));
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse createUser(CreateUserRequest request) {
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase();

        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new IllegalArgumentException("Username is already in use");
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("Email address is already in use");
        }

        AppUser user = new AppUser(
                username,
                request.fullName().trim(),
                email,
                passwordEncoder.encode(request.password()),
                request.role()
        );
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public void changePassword(String username, ChangePasswordRequest request) {
        AppUser user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new NoSuchElementException("User not found"));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("New password must be different from the current password");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    @Transactional
    public void deleteUser(Long id, String currentUsername) {
        AppUser target = userRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("User not found"));

        if (target.getUsername().equalsIgnoreCase(currentUsername)) {
            throw new IllegalStateException("You cannot delete your own account while signed in");
        }
        if (target.getRole() == Role.ADMIN && target.isActive()
                && userRepository.countByRoleAndActiveTrue(Role.ADMIN) <= 1) {
            throw new IllegalStateException("Cannot delete the last active administrator account");
        }
        userRepository.delete(target);
    }
}
