package com.crm.auth.service;

import com.crm.auth.dto.AuthDto;
import com.crm.auth.entity.RefreshToken;
import com.crm.auth.entity.User;
import com.crm.auth.repository.RefreshTokenRepository;
import com.crm.auth.repository.UserRepository;
import com.crm.auth.security.JwtUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtUtils jwtUtils;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public AuthDto.LoginResponse login(AuthDto.LoginRequest request) {
        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new RuntimeException("Invalid username or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new RuntimeException("Invalid username or password");
        }

        if (user.getStatus() != User.UserStatus.ACTIVE) {
            throw new RuntimeException("Account is not active");
        }

        String accessToken = jwtUtils.generateToken(user.getUsername(), user.getRole().name(), user.getId());
        String refreshTokenStr = jwtUtils.generateRefreshToken(user.getUsername());

        // Store refresh token
        refreshTokenRepository.deleteByUserId(user.getId());
        RefreshToken refreshToken = RefreshToken.builder()
                .userId(user.getId())
                .token(refreshTokenStr)
                .expiresAt(LocalDateTime.now().plusDays(7))
                .build();
        refreshTokenRepository.save(refreshToken);

        return AuthDto.LoginResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshTokenStr)
                .tokenType("Bearer")
                .expiresIn(86400L)
                .user(AuthDto.toUserInfo(user))
                .build();
    }

    public AuthDto.TokenValidationResponse validateToken(String token) {
        if (!jwtUtils.validateToken(token)) {
            return new AuthDto.TokenValidationResponse(false, null, null, null);
        }
        return AuthDto.TokenValidationResponse.builder()
                .valid(true)
                .username(jwtUtils.getUsernameFromToken(token))
                .role(jwtUtils.getRoleFromToken(token))
                .userId(jwtUtils.getUserIdFromToken(token))
                .build();
    }

    @Transactional
    public AuthDto.UserInfo createUser(AuthDto.CreateUserRequest request) {
        if (userRepository.existsByUsername(request.getUsername())) {
            throw new RuntimeException("Username already exists");
        }
        User.UserRole role = User.UserRole.AGENT;
        if (request.getRole() != null) {
            role = User.UserRole.valueOf(request.getRole());
        }
        User user = User.builder()
                .username(request.getUsername())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName())
                .email(request.getEmail())
                .role(role)
                .status(User.UserStatus.ACTIVE)
                .build();
        return AuthDto.toUserInfo(userRepository.save(user));
    }

    public List<AuthDto.UserInfo> getAllUsers() {
        return userRepository.findAll().stream()
                .map(AuthDto::toUserInfo)
                .collect(Collectors.toList());
    }

    public AuthDto.UserInfo getUserById(UUID id) {
        return userRepository.findById(id)
                .map(AuthDto::toUserInfo)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    @Transactional
    public void logout(UUID userId) {
        refreshTokenRepository.deleteByUserId(userId);
    }
}