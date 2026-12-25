package com.lamrin.EmployeeSystem.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${aurevia.security.cors.allowed-origins:}")
    private String allowedOrigins;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        // Use cookie-based CSRF token readable by same-origin JS (X-XSRF-TOKEN header)
        CookieCsrfTokenRepository csrfRepository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfRepository.setCookiePath("/");

        CsrfTokenRequestAttributeHandler csrfHandler = new CsrfTokenRequestAttributeHandler();
        csrfHandler.setCsrfRequestAttributeName(null);

        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfRepository)
                        .csrfTokenRequestHandler(csrfHandler)
                )
                .headers(headers -> headers
                        .contentTypeOptions(Customizer.withDefaults())
                        .frameOptions(frame -> frame.deny())
                        .referrerPolicy(ref -> ref.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true)
                                .maxAgeInSeconds(31536000)
                        )
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'self'; " +
                                "script-src 'self' https://unpkg.com https://cdn.jsdelivr.net 'unsafe-inline'; " +
                                "style-src 'self' https://fonts.googleapis.com 'unsafe-inline'; " +
                                "font-src 'self' https://fonts.gstatic.com data:; " +
                                "img-src 'self' data: blob:; " +
                                "connect-src 'self' https://unpkg.com https://cdn.jsdelivr.net; " +
                                "frame-ancestors 'none'; " +
                                "base-uri 'self'; " +
                                "form-action 'self'"
                        ))
                )
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                        .sessionFixation(fixation -> fixation.migrateSession())
                        .maximumSessions(5)
                )
                .authorizeHttpRequests(auth -> auth
                        // Public static login resources & health probes
                        .requestMatchers(
                                "/login.html",
                                "/css/**",
                                "/js/**",
                                "/assets/**",
                                "/favicon.svg",
                                "/favicon.ico",
                                "/actuator/health",
                                "/actuator/health/**",
                                "/api/health",
                                "/api/auth/csrf",
                                "/error"
                        ).permitAll()

                        // Admin-only user management API
                        .requestMatchers("/api/users/**").hasRole("ADMIN")

                        // Department operations: read by ADMIN & HR; mutations ADMIN only
                        .requestMatchers(HttpMethod.GET, "/departments", "/departments/**").hasAnyRole("ADMIN", "HR")
                        .requestMatchers(HttpMethod.POST, "/departments", "/departments/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/departments", "/departments/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/departments", "/departments/**").hasRole("ADMIN")

                        // Employee operations: read/create/update by ADMIN & HR; delete ADMIN only
                        .requestMatchers(HttpMethod.GET, "/emp", "/emp/**").hasAnyRole("ADMIN", "HR")
                        .requestMatchers(HttpMethod.POST, "/emp", "/emp/**").hasAnyRole("ADMIN", "HR")
                        .requestMatchers(HttpMethod.PUT, "/emp", "/emp/**").hasAnyRole("ADMIN", "HR")
                        .requestMatchers(HttpMethod.DELETE, "/emp", "/emp/**").hasRole("ADMIN")

                        // Authenticated auth utilities
                        .requestMatchers("/api/auth/me", "/api/auth/change-password").authenticated()

                        // Protected HTML pages and any other route
                        .anyRequest().authenticated()
                )
                .formLogin(form -> form
                        .loginPage("/login.html")
                        .loginProcessingUrl("/api/auth/login")
                        .successHandler((request, response, authentication) -> {
                            String role = authentication.getAuthorities().stream()
                                    .findFirst()
                                    .map(a -> a.getAuthority().replace("ROLE_", ""))
                                    .orElse("HR");
                            writeJson(response, HttpServletResponse.SC_OK,
                                    "{\"authenticated\":true,\"username\":\"" + escapeJson(authentication.getName()) +
                                    "\",\"role\":\"" + escapeJson(role) + "\"}");
                        })
                        .failureHandler((request, response, exception) ->
                                writeJson(response, HttpServletResponse.SC_UNAUTHORIZED,
                                        "{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"Invalid username or password\"}"))
                        .permitAll()
                )
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .invalidateHttpSession(true)
                        .clearAuthentication(true)
                        .deleteCookies("AUREVIA_SESSION")
                        .logoutSuccessHandler((request, response, authentication) ->
                                writeJson(response, HttpServletResponse.SC_OK, "{\"authenticated\":false,\"message\":\"Signed out\"}"))
                        .permitAll()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            if (isApiRequest(request)) {
                                writeJson(response, HttpServletResponse.SC_UNAUTHORIZED,
                                        "{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"Authentication required\"}");
                            } else {
                                response.sendRedirect("/login.html");
                            }
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            if (isApiRequest(request)) {
                                writeJson(response, HttpServletResponse.SC_FORBIDDEN,
                                        "{\"status\":403,\"error\":\"Forbidden\",\"message\":\"Insufficient permissions for this action\"}");
                            } else {
                                response.sendRedirect("/index.html");
                            }
                        })
                );

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        List<String> origins = allowedOrigins == null || allowedOrigins.isBlank()
                ? List.of()
                : Arrays.stream(allowedOrigins.split(","))
                        .map(String::trim)
                        .filter(s -> !s.isEmpty())
                        .toList();

        configuration.setAllowedOrigins(origins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Content-Type", "X-XSRF-TOKEN", "X-Requested-With"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    private boolean isApiRequest(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String accept = request.getHeader("Accept");
        String xrw = request.getHeader("X-Requested-With");
        return uri.startsWith("/emp")
                || uri.startsWith("/departments")
                || uri.startsWith("/api/")
                || "XMLHttpRequest".equalsIgnoreCase(xrw)
                || (accept != null && accept.contains("application/json"));
    }

    private void writeJson(HttpServletResponse response, int status, String json) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(json);
    }

    private String escapeJson(String value) {
        if (value == null) return "";
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
