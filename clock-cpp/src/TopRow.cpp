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

// The Chinese font is 7 rows tall and fills rows 0 to 6, so lines roll in steps of 8.
constexpr int    LINE_STEP     = 8;
constexpr int    CHINESE_WIDTH = 8;
constexpr double LINE_HOLD_S   = 3.0;

// Keeps the lines off the low, the high and the animation below.
class LineClip : public rgb_matrix::Canvas {
public:
    LineClip(rgb_matrix::Canvas* target, int left, int right) : _target(target), _left(left), _right(right) {}
    int  width()  const override { return _target->width(); }
    int  height() const override { return _target->height(); }
    void SetPixel(int x, int y, uint8_t r, uint8_t g, uint8_t b) override {
        if (y >= 0 && y < LINE_STEP - 1 && x >= _left && x < _right) _target->SetPixel(x, y, r, g, b);
    }
    void Clear() override {}
    void Fill(uint8_t, uint8_t, uint8_t) override {}

private:
    rgb_matrix::Canvas* _target;
    int _left, _right;
};

struct Piece {
    bool        chinese;
    std::string text;
    int         length;  // characters
};

// Splits a line where it changes between plain text and Chinese.
std::vector<Piece> split(const std::string& text) {
    std::vector<Piece> pieces;
    for (std::size_t i = 0; i < text.size();) {
        const auto lead = static_cast<unsigned char>(text[i]);
        const std::size_t bytes = lead < 0xC0 ? 1 : lead < 0xE0 ? 2 : lead < 0xF0 ? 3 : 4;
        const bool chinese = bytes >= 3;
        if (pieces.empty() || pieces.back().chinese != chinese) pieces.push_back({chinese, "", 0});
        pieces.back().text += text.substr(i, bytes);
        ++pieces.back().length;
        i += bytes;
    }
    return pieces;
}

void drawLine(rgb_matrix::Canvas* canvas, const rgb_matrix::Font& font, int fontWidth,
              const rgb_matrix::Font& chinese, int baseline, int dy, const TopRow::Line& line) {
    const auto pieces = split(line.text);
    int total = -1;  // the last character's own gap
    for (std::size_t i = 0; i < pieces.size(); ++i)
        total += pieces[i].length * (pieces[i].chinese ? CHINESE_WIDTH : fontWidth) + (i ? 1 : 0);

    int x = (canvas->width() - total) / 2;
    for (const auto& piece : pieces) {
        rgb_matrix::DrawText(canvas, piece.chinese ? chinese : font, x,
                             (piece.chinese ? LINE_STEP - 1 : baseline) + dy, line.color, piece.text.c_str());
        x += piece.length * (piece.chinese ? CHINESE_WIDTH : fontWidth) + 1;
    }
}

// One strip with the temperature on top and the lines below it. It rolls up line by line,
// and from the last one back round to the first.
void drawLines(rgb_matrix::Canvas* canvas, const rgb_matrix::Font& font, int fontWidth,
               const rgb_matrix::Font& chinese, int baseline, const TopRow& row, double seconds) {
    const int first = row.temperature ? 1 : 0;
    const int count = static_cast<int>(row.lines.size()) + first;
    const double turn = LINE_HOLD_S + ROLL_S;
    const double t    = std::fmod(seconds, count * turn);
    const int    at   = std::min(count - 1, static_cast<int>(t / turn));
    const double into = t - at * turn;

    auto item = [&](int index, int dy, double shownFor) {
        if (index < first) drawTemperature(canvas, font, fontWidth, baseline + dy, row, shownFor);
        else               drawLine(canvas, font, fontWidth, chinese, baseline, dy, row.lines[index - first]);
    };
    if (into < LINE_HOLD_S || count == 1) {
        item(at, 0, into);
        return;
    }
    const double p     = std::clamp((into - LINE_HOLD_S) / ROLL_S, 0.0, 1.0);
    const int    moved = static_cast<int>(std::lround(p * p * (3.0 - 2.0 * p) * LINE_STEP));
    item(at, -moved, LINE_HOLD_S);
    item((at + 1) % count, LINE_STEP - moved, -1.0);
}

}  // namespace

void drawTopRow(rgb_matrix::Canvas* target, const rgb_matrix::Font& font, int fontWidth,
                int baseline, const TopRow& row, double seconds,
                const rgb_matrix::Font* chinese) {
    RowClip clip(target);
    rgb_matrix::Canvas* canvas = &clip;
    const int width = canvas->width();

    rgb_matrix::DrawText(canvas, font, 1, baseline, row.lowColor, (row.low + DEGREE).c_str());
    const int highX = width - (static_cast<int>(row.high.size()) + 1) * fontWidth;
    rgb_matrix::DrawText(canvas, font, highX, baseline, row.highColor, (row.high + DEGREE).c_str());

    if (chinese && !row.lines.empty()) {
        const int lowEnd = 1 + (static_cast<int>(row.low.size()) + 1) * fontWidth;
        LineClip lineClip(target, lowEnd, highX);
        drawLines(&lineClip, font, fontWidth, *chinese, baseline, row, seconds);
        return;
    }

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
