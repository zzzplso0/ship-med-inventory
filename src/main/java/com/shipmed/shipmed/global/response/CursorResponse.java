package com.shipmed.shipmed.global.response;

import com.shipmed.shipmed.global.request.CursorCodec;

import java.util.List;
import java.util.function.Function;

public record CursorResponse<T>(
        List<T> content,
        String nextCursor,
        boolean hasNext
) {
    public static <T> CursorResponse<T> of(List<T> rows, int size, Function<T, ?> keyOf) {
        boolean hasNext = rows.size() > size;
        List<T> content = hasNext ? List.copyOf(rows.subList(0, size)) : rows;
        String nextCursor = hasNext ? CursorCodec.encode(keyOf.apply(content.get(size - 1))) : null;

        return new CursorResponse<>(content, nextCursor, hasNext);
    }

    public <R> CursorResponse<R> map(Function<T, R> mapper) {
        return new CursorResponse<>(content.stream().map(mapper).toList(), nextCursor, hasNext);
    }
}
