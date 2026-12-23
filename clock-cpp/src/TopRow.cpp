#include "TopRow.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <utility>

namespace {

constexpr int    ROW_TOP    = 1;
constexpr int    ROW_BOTTOM = 7;
constexpr int    ROLL_ROWS  = ROW_BOTTOM - ROW_TOP + 1;
constexpr double HOLD_S     = 5.0;
constexpr double ROLL_S     = 0.4;
constexpr double ARROW_S    = 1.0;

constexpr const char* DEGREE = "\xC2\xB0";

// Rolling text must not spill into the animation area below the row.
class RowClip : public rgb_matrix::Canvas {
public:
    explicit RowClip(rgb_matrix::Canvas* target) : _target(target) {}
    int  width()  const override { return _target->width(); }
    int  height() const override { return _target->height(); }
    void SetPixel(int x, int y, uint8_t r, uint8_t g, uint8_t b) override {
        if (y >= ROW_TOP && y <= ROW_BOTTOM) _target->SetPixel(x, y, r, g, b);
    }
    void Clear() override {}
    void Fill(uint8_t, uint8_t, uint8_t) override {}

private:
    rgb_matrix::Canvas* _target;
};

// Rising arrow in a 5x5 box, in drawing order: shaft from tail to tip, then the head.
constexpr std::array<std::pair<int, int>, 9> ARROW = {{
    {0, 4}, {1, 3}, {2, 2}, {3, 1}, {4, 0},
    {3, 0}, {4, 1},
    {2, 0}, {4, 2},
}};
constexpr std::array<std::size_t, 7> ARROW_STEPS = {1, 2, 3, 4, 5, 7, 9};

void drawArrow(rgb_matrix::Canvas* canvas, int x, int top, bool rising,
               const rgb_matrix::Color& color, double drawnFor) {
    if (drawnFor < 0.0) return;
    auto step = std::min(ARROW_STEPS.size() - 1,
                         static_cast<std::size_t>(drawnFor / ARROW_S * ARROW_STEPS.size()));
    for (std::size_t i = 0; i < ARROW_STEPS[step]; ++i) {
        int dy = rising ? ARROW[i].second : 4 - ARROW[i].second;
        canvas->SetPixel(x + ARROW[i].first, top + dy, color.r, color.g, color.b);
    }
}

// Digits and degree sign, then a 2 pixel gap and the arrow when there is a trend.
void drawTemperature(rgb_matrix::Canvas* canvas, const rgb_matrix::Font& font, int fontWidth,
                     int baseline, const TopRow& row, double arrowFor) {
    const std::string text = std::to_string(*row.temperature) + DEGREE;
    const int textW = (static_cast<int>(text.size()) - 1) * fontWidth - 1;  // the degree sign is 2 bytes
    const int total = textW + (row.trend != 0 ? 2 + 5 : 0);
    const int x     = (canvas->width() - total) / 2;

    rgb_matrix::DrawText(canvas, font, x, baseline, row.temperatureColor, text.c_str());
    if (row.trend != 0)
        drawArrow(canvas, x + textW + 2, baseline - 5, row.trend > 0, row.temperatureColor, arrowFor);
}

}  // namespace

void drawTopRow(rgb_matrix::Canvas* target, const rgb_matrix::Font& font, int fontWidth,
                int baseline, const TopRow& row, double seconds) {
    RowClip clip(target);
    rgb_matrix::Canvas* canvas = &clip;
    const int width = canvas->width();

    rgb_matrix::DrawText(canvas, font, 1, baseline, row.lowColor, (row.low + DEGREE).c_str());
    const int highX = width - (static_cast<int>(row.high.size()) + 1) * fontWidth;
    rgb_matrix::DrawText(canvas, font, highX, baseline, row.highColor, (row.high + DEGREE).c_str());

    auto condition = [&](int dy) {
        const int x = std::max(0, (width - static_cast<int>(row.condition.size()) * fontWidth) / 2);
        rgb_matrix::DrawText(canvas, font, x, baseline + dy, row.conditionColor, row.condition.c_str());
    };
    if (!row.temperature) {
        condition(0);
        return;
    }
    auto temperature = [&](int dy, double arrowFor) {
        drawTemperature(canvas, font, fontWidth, baseline + dy, row, arrowFor);
    };
    auto rolled = [](double t) {
        const double p = std::clamp(t / ROLL_S, 0.0, 1.0);
        return static_cast<int>(std::lround(p * p * (3.0 - 2.0 * p) * ROLL_ROWS));
    };

    // The temperature sits below the condition on one strip: the strip slides up to show
    // it, holds, then slides back down.
    double t = std::fmod(seconds, 2.0 * (HOLD_S + ROLL_S));
    if (t < HOLD_S) {
        condition(0);
    } else if ((t -= HOLD_S) < ROLL_S) {
        condition(-rolled(t));
        temperature(ROLL_ROWS - rolled(t), -1.0);
    } else if ((t -= ROLL_S) < HOLD_S) {
        temperature(0, t);
    } else {
        t -= HOLD_S;
        temperature(rolled(t), HOLD_S);
        condition(rolled(t) - ROLL_ROWS);
    }
}
