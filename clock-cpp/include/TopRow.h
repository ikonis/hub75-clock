#pragma once

#include <optional>
#include <string>

#include "graphics.h"

// The strip above the time: low on the left, high on the right, and a centre that
// alternates between the condition word and the current temperature.
struct TopRow {
    std::string low;                 // digits only, or "--"
    std::string high;
    std::string condition;           // already shortened for display
    std::optional<int> temperature;  // empty: the centre just shows the condition
    int trend = 0;                   // 1 rising, -1 falling, 0 no arrow

    rgb_matrix::Color lowColor, highColor, conditionColor, temperatureColor;
};

// `seconds` is a running clock. The animation depends only on it, never on the frame
// rate, so every clock moves at the same speed.
void drawTopRow(rgb_matrix::Canvas* canvas, const rgb_matrix::Font& font, int fontWidth,
                int baseline, const TopRow& row, double seconds);
