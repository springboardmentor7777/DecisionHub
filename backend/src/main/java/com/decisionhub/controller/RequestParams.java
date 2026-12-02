package com.decisionhub.controller;

import java.util.Arrays;
import java.util.Locale;

final class RequestParams {
    private RequestParams() {}

    /** Parses an optional enum query parameter (case-insensitive). Blank means "not provided". */
    static <E extends Enum<E>> E parseEnum(Class<E> type, String value, String name) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return Enum.valueOf(type, value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException(name + " must be one of " + Arrays.toString(type.getEnumConstants()));
        }
    }
}
