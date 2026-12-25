package com.lamrin.EmployeeSystem.config;

import com.lamrin.EmployeeSystem.entity.AppUser;
import com.lamrin.EmployeeSystem.entity.Role;
import com.lamrin.EmployeeSystem.repository.AppUserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;

    @Value("${aurevia.bootstrap.admin.username:admin}")
    private String adminUsername;

    @Value("${aurevia.bootstrap.admin.email:admin@aurevia.local}")
    private String adminEmail;

    @Value("${aurevia.bootstrap.admin.full-name:Workspace Administrator}")
    private String adminFullName;

    @Value("${aurevia.bootstrap.admin.password:}")
    private String adminPassword;

    @Value("${aurevia.bootstrap.hr.username:}")
    private String hrUsername;

    @Value("${aurevia.bootstrap.hr.email:}")
    private String hrEmail;

    @Value("${aurevia.bootstrap.hr.full-name:HR Manager}")
    private String hrFullName;

    @Value("${aurevia.bootstrap.hr.password:}")
    private String hrPassword;

    public DataInitializer(AppUserRepository userRepository,
                           PasswordEncoder passwordEncoder,
                           Environment environment) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.environment = environment;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        boolean isTest = Arrays.asList(environment.getActiveProfiles()).contains("test");

        if (isTest) {
            return;
        }

        if (userRepository.count() == 0) {
            String passwordToUse = adminPassword == null ? "" : adminPassword.trim();
            if (passwordToUse.isEmpty()) {
                if (isProd) {
                    throw new IllegalStateException(
                            "No users exist in AUREVIA and ADMIN_PASSWORD is not set. " +
                            "Please configure ADMIN_PASSWORD in your environment before starting in production."
                    );
                }
                passwordToUse = generateSecureRandomPassword();
                log.warn("=================================================================");
                log.warn("AUREVIA INITIAL ADMINISTRATOR BOOTSTRAPPED (LOCAL MODE)");
                log.warn("Username : {}", adminUsername);
                log.warn("Email    : {}", adminEmail);
                log.warn("Password : {}", passwordToUse);
                log.warn("Set ADMIN_PASSWORD env var or change this password immediately.");
                log.warn("=================================================================");
            } else if (passwordToUse.length() < 10) {
                log.warn("ADMIN_PASSWORD is shorter than 10 characters. Use a strong password in production.");
            }

            AppUser admin = new AppUser(
                    adminUsername.trim(),
                    adminFullName.trim(),
                    adminEmail.trim().toLowerCase(),
                    passwordEncoder.encode(passwordToUse),
                    Role.ADMIN
            );
            userRepository.save(admin);
            log.info("Created initial AUREVIA administrator account: {}", admin.getUsername());
        }

        // Optional HR account provisioning via environment variables
        if (hrUsername != null && !hrUsername.isBlank()
                && hrEmail != null && !hrEmail.isBlank()
                && hrPassword != null && !hrPassword.isBlank()
                && !userRepository.existsByUsernameIgnoreCase(hrUsername.trim())) {
            AppUser hrUser = new AppUser(
                    hrUsername.trim(),
                    hrFullName.trim(),
                    hrEmail.trim().toLowerCase(),
                    passwordEncoder.encode(hrPassword.trim()),
                    Role.HR
            );
            userRepository.save(hrUser);
            log.info("Created bootstrap HR account: {}", hrUser.getUsername());
        }
    }

    private String generateSecureRandomPassword() {
        byte[] bytes = new byte[15];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
