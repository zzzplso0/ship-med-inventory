package com.shipmed.shipmed.domain.user.service;

import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.exception.ShipNotFoundException;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.domain.user.dto.UserMapper;
import com.shipmed.shipmed.domain.user.dto.request.UserCreateRequest;
import com.shipmed.shipmed.domain.user.dto.request.UserEmailUpdateRequest;
import com.shipmed.shipmed.domain.user.dto.response.UserDto;
import com.shipmed.shipmed.domain.user.entity.User;
import com.shipmed.shipmed.domain.user.exception.UserDuplicateException;
import com.shipmed.shipmed.domain.user.exception.UserEmailDuplicateException;
import com.shipmed.shipmed.domain.user.exception.UserNotFoundException;
import com.shipmed.shipmed.domain.user.repository.UserRepository;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import lombok.RequiredArgsConstructor;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Limit;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Transactional(readOnly = true)
@RequiredArgsConstructor
@Service
public class UserServiceImpl implements UserService {

    private static final String UQ_USER_LOGIN = "uq_user_login";
    private static final String UQ_USER_EMAIL = "uq_user_email";

    private final UserRepository userRepository;
    private final ShipRepository shipRepository;
    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    @Override
    public UserDto create(UserCreateRequest userCreateRequest) {
        Ship ship = null;
        if (userCreateRequest.shipId() != null) {
            ship = shipRepository.findById(userCreateRequest.shipId())
                    .orElseThrow(ShipNotFoundException::new);
        }

        boolean existsUser = userRepository.existsByLoginId(userCreateRequest.loginId());
        if (existsUser) {
            throw new UserDuplicateException();
        }

        String email = userCreateRequest.email().strip().toLowerCase();
        boolean existsEmail = userRepository.existsByEmail(email);
        if (existsEmail) {
            throw new UserEmailDuplicateException();
        }

        User user = new User(
                userCreateRequest.loginId(),
                email,
                userCreateRequest.name(),
                passwordEncoder.encode(userCreateRequest.password()),
                userCreateRequest.role(),
                ship
        );

        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            // 동시 요청이 중복 확인을 함께 통과한 경우. 다른 제약 위반은 409로 바꾸지 않는다.
            if (ex.getCause() instanceof ConstraintViolationException cause
                    && UQ_USER_LOGIN.equals(cause.getConstraintName())) {
                throw new UserDuplicateException();
            }

            if (ex.getCause() instanceof ConstraintViolationException cause
                    && UQ_USER_EMAIL.equals(cause.getConstraintName())) {
                throw new UserEmailDuplicateException();
            }
            throw ex;
        }

        return userMapper.toDto(user);
    }

    @Transactional
    @Override
    public UserDto updateEmail(Long userId, UserEmailUpdateRequest userEmailUpdateRequest) {
        User user = userRepository.findById(userId)
                .orElseThrow(UserNotFoundException::new);

        String email = userEmailUpdateRequest.email().strip().toLowerCase();

        if (email.equals(user.getEmail())) {
            return userMapper.toDto(user);
        }

        boolean existsEmail = userRepository.existsByEmail(email);

        if (existsEmail) {
            throw new UserEmailDuplicateException();
        }

        user.changeEmail(email);

        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            if (ex.getCause() instanceof ConstraintViolationException cause
                    && UQ_USER_EMAIL.equals(cause.getConstraintName())) {
                throw new UserEmailDuplicateException();
            }

            throw ex;
        }

        return userMapper.toDto(user);
    }

    @Override
    public CursorResponse<UserDto> getAllUsers(IdCursor after, int size) {
        Long standard = (after == null) ? 0L : after.id();

        List<User> users = userRepository.findByIdGreaterThanOrderByIdAsc(standard, Limit.of(size + 1));

        return CursorResponse.of(users, size, user -> new IdCursor(user.getId())).map(userMapper::toDto);
    }
}
