package com.shipmed.shipmed.domain.user.controller;

import com.shipmed.shipmed.domain.user.dto.request.UserCreateRequest;
import com.shipmed.shipmed.domain.user.dto.request.UserEmailUpdateRequest;
import com.shipmed.shipmed.domain.user.dto.response.UserDto;
import com.shipmed.shipmed.domain.user.service.UserService;
import com.shipmed.shipmed.global.request.CursorCodec;
import com.shipmed.shipmed.global.request.CursorQuery;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RequiredArgsConstructor
@RequestMapping("/api/users")
@RestController
public class UserController {

    private final UserService userService;

    @PostMapping
    public ResponseEntity<UserDto> createUser(@Valid @RequestBody UserCreateRequest userCreateRequest) {
        UserDto userDto = userService.create(userCreateRequest);

        return ResponseEntity.status(HttpStatus.CREATED).body(userDto);
    }

    @GetMapping
    public ResponseEntity<CursorResponse<UserDto>> getAllUsers(@Valid @ModelAttribute CursorQuery cursorQuery) {
        IdCursor after = CursorCodec.decode(cursorQuery.cursor(), IdCursor.class);

        return ResponseEntity.ok(userService.getAllUsers(after, cursorQuery.size()));
    }

    @PatchMapping("/{userId}/email")
    public ResponseEntity<UserDto> updateUserEmail(@PathVariable Long userId,
                                                   @Valid @RequestBody UserEmailUpdateRequest emailUpdateRequest)
    {
        UserDto update = userService.updateEmail(userId, emailUpdateRequest);

        return ResponseEntity.ok(update);
    }
}
