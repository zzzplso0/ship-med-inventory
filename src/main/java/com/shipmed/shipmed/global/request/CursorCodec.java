package com.shipmed.shipmed.global.request;

import com.shipmed.shipmed.global.exception.InvalidCursorException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.util.Base64;

public final class CursorCodec {

    private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();
    private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DECODER = Base64.getUrlDecoder();

    private CursorCodec() {}

    public static String encode(Object key) {
        return ENCODER.encodeToString(JSON_MAPPER.writeValueAsBytes(key));
    }

    public static <T> T decode(String cursor, Class<T> type) {
        if (cursor == null) {
            return null;
        }

        try {
            return JSON_MAPPER.readValue(DECODER.decode(cursor), type);
        } catch (IllegalArgumentException | JacksonException e) {
            throw new InvalidCursorException();
        }
    }
}
