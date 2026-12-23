#include "Alert.h"

#include <cmath>
#include <cstdio>

namespace {

constexpr int    BOTTOM_ROW      = 7;
constexpr double PIXELS_PER_S    = 25.0;

}  // namespace

std::time_t parseExpiry(const std::string& text) {
    std::tm tm{};
    int used = 0;
    if (std::sscanf(text.c_str(), "%4d-%2d-%2d%*1[T ]%2d:%2d:%2d%n", &tm.tm_year, &tm.tm_mon,
                    &tm.tm_mday, &tm.tm_hour, &tm.tm_min, &tm.tm_sec, &used) != 6 || used == 0)
        return 0;
    tm.tm_year -= 1900;
    tm.tm_mon  -= 1;

    std::size_t zone = static_cast<std::size_t>(used);
    if (zone < text.size() && text[zone] == '.')
        zone = text.find_first_not_of("0123456789", zone + 1);
    if (zone == std::string::npos || zone >= text.size()) return 0;

    long offset = 0;
    if (text[zone] == '+' || text[zone] == '-') {
        int hours = 0, minutes = 0;
        if (std::sscanf(text.c_str() + zone + 1, "%2d:%2d", &hours, &minutes) != 2) return 0;
        offset = (hours * 60L + minutes) * 60L * (text[zone] == '-' ? -1 : 1);
    } else if (text[zone] != 'Z') {
        return 0;
    }
    return timegm(&tm) - offset;
}

void drawAlert(rgb_matrix::Canvas* canvas, const rgb_matrix::Font& font, int fontWidth,
               int baseline, const Alert& alert, const rgb_matrix::Color& textColor,
               const rgb_matrix::Color& background, double seconds) {
    const int width = canvas->width();
    for (int y = 0; y <= BOTTOM_ROW; ++y)
        for (int x = 0; x < width; ++x)
            canvas->SetPixel(x, y, background.r, background.g, background.b);

    const int    textWidth = static_cast<int>(alert.message.size()) * fontWidth;
    const double travelled = std::fmod((seconds - alert.startedAt) * PIXELS_PER_S, width + textWidth);
    rgb_matrix::DrawText(canvas, font, width - static_cast<int>(travelled), baseline, textColor,
                         alert.message.c_str());
}
