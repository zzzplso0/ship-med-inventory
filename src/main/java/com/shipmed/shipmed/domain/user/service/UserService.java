package com.shipmed.shipmed.domain.user.service;

import com.shipmed.shipmed.domain.user.dto.request.UserCreateRequest;
import com.shipmed.shipmed.domain.user.dto.request.UserEmailUpdateRequest;
import com.shipmed.shipmed.domain.user.dto.response.UserDto;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;

public interface UserService {

    UserDto create(UserCreateRequest userCreateRequest);
    UserDto updateEmail(Long userId, UserEmailUpdateRequest userEmailUpdateRequest);
    CursorResponse<UserDto> getAllUsers(IdCursor after, int size);
}
