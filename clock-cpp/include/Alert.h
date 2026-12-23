#pragma once

#include <ctime>
#include <string>

#include "graphics.h"

// A weather warning from Home Assistant. It replaces the top row until it is cleared
// or expires; the time and the animations stay visible below it.
struct Alert {
    std::string message;
    std::time_t expires = 0;    // 0: no expiry, stays until cleared
    double      startedAt = 0;  // same clock as the `seconds` passed to drawAlert

    bool active(std::time_t now) const {
        return !message.empty() && (expires == 0 || now < expires);
    }
};

// ISO 8601 with a UTC offset, such as "2026-04-25T16:45:00-05:00". 0 if it is not that.
std::time_t parseExpiry(const std::string& text);

void drawAlert(rgb_matrix::Canvas* canvas, const rgb_matrix::Font& font, int fontWidth,
               int baseline, const Alert& alert, const rgb_matrix::Color& textColor,
               const rgb_matrix::Color& background, double seconds);
