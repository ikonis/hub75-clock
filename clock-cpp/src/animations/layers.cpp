// A holiday in the real weather. Back to front: the sky, clouds and birds, the
// characters, then whatever is falling.
//
// Theme entry: { "name": "layers", "cast": "turkeyrun" }
//
// The characters are a see-through scene file. The rest is drawn here, from the sky
// (dawn, day, dusk, night) and the weather that Home Assistant sends with the theme.
// The picture is put together 15 times a second and kept in between, so a higher
// frame rate costs no more than a plain scene does.
#include "Animation.h"
#include "ScenePlayer.h"
#include "WeatherAnimator.h"

#include <chrono>
#include <cmath>
#include <functional>
#include <iostream>
#include <memory>

namespace {
constexpr int W = 64, H = 32, TOP = 7, FPS = 15;
using Color = std::array<double, 3>;

double hash(double n) { const double s = std::sin(n * 127.1 + 311.7) * 43758.5453; return s - std::floor(s); }
double mod(double a, double b) { return a - std::floor(a / b) * b; }
int    round_(double v) { return static_cast<int>(std::floor(v + .5)); }
Color  mix(const Color& a, const Color& b, double k) {
    return {a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k};
}

struct Sky { Color top, bottom, cloud, edge; };
const Sky DAWN {{34, 12, 70}, {124, 62, 22}, {62, 48, 74}, {120, 84, 92}};
const Sky DAY  {{0, 14, 104}, {0, 44, 96},   {70, 78, 98}, {132, 142, 164}};
const Sky DUSK {{40, 16, 84}, {118, 50, 20}, {58, 42, 70}, {122, 76, 84}};
// Dim greys go black on the panel in a dark room, so clouds at night are deep blue.
const Sky NIGHT{{2, 2, 28},   {2, 2, 28},    {30, 34, 132}, {135, 145, 245}};

using Art = std::vector<const char*>;
const Art PUFF_BIG{".....WWWW........", "...WWWWWWWW.WWW..", ".WWWWWWWWWWWWWWW.",
                   "WWWWWWWWWWWWWWWWW", "GGWWWWWWGGWWWWGGG", ".GGGGGGGGGGGGGGG."};
const Art PUFF_MID{"....WWW....", ".WWWWWWWW..", "WWWWWWWWWWW", "GGWWWGGWWGG", ".GGGGGGGGG."};
const Art PUFF_SMALL{"..WWW...", ".WWWWWW.", "WWWWWWWW", ".GGGGGG."};
const Art GOOSE[3]{{"W.W", ".W."}, {"...", "WWW"}, {".W.", "W.W"}};

class LayersAnimation : public Animation {
public:
    LayersAnimation(const nlohmann::json& cfg, const WeatherAnimator& animator)
        : _cfg(cfg), _animator(animator) {
        const auto& cameo = cfg.at("_cameo");
        if (cameo.contains("cast") && cameo["cast"].is_string()) _cast = cameo["cast"].get<std::string>();
    }

    void update() override {
        using namespace std::chrono;
        const long long ms = duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count();
        const long long step = ms * FPS / 1000;
        if (step == _step) return;
        _step = step;
        compose(ms);
    }

    void draw(rgb_matrix::FrameCanvas* canvas) override {
        if (_step < 0) return;
        for (int y = TOP; y < H; ++y)
            for (int x = 0; x < W; ++x) {
                const Color& c = _px[y * W + x];
                render::SetPixel(canvas, x, y, int(c[0]), int(c[1]), int(c[2]));
            }
    }

    bool isDone() const override { return false; }
    const std::string& name() const override { static const std::string n = "layers"; return n; }
    const std::string& layer() const override { static const std::string l = "foreground"; return l; }
    bool persistent() const override { return true; }

private:
    nlohmann::json _cfg;
    const WeatherAnimator& _animator;
    std::string _cast, _seenSky = "?", _seenWeather = "?", _wx;
    const Sky* _sky = &DAY;
    bool _deck = false;
    ScenePlayer _scene;
    long long _step = -1;
    std::array<Color, W * H> _px{}, _base{};
    std::array<int, W> _hit{};

    void px(double fx, double fy, const Color& c) {
        const int x = round_(fx), y = round_(fy);
        if (x >= 0 && x < W && y >= TOP && y < H) _px[y * W + x] = c;
    }
    void art(const Art& a, double fx, double fy, const Color& w, const Color& g, const Color* edge = nullptr) {
        const int x = round_(fx), y = round_(fy);
        for (std::size_t j = 0; j < a.size(); ++j)
            for (int i = 0; a[j][i]; ++i)
                if (a[j][i] != '.') px(x + i, y + static_cast<int>(j), a[j][i] == 'W' ? w : g);
        if (edge)  // light along the top of the shape
            for (int i = 0; a[0][i]; ++i)
                for (std::size_t j = 0; j < a.size(); ++j)
                    if (a[j][i] != '.') { px(x + i, y + static_cast<int>(j), *edge); break; }
    }
    void disc(int cx, int cy, int r, const std::function<Color(int, int)>& c) {
        for (int y = -r; y <= r; ++y)
            for (int x = -r; x <= r; ++x)
                if (x * x + y * y <= r * r + r * .6) px(cx + x, cy + y, c(x, y));
    }

    // ── Sky, drawn once per change ─────────────────────────────────────────
    void refresh() {
        _seenSky = _animator.sky;
        _seenWeather = _animator.skyWeather.empty() ? _animator.condition : _animator.skyWeather;
        _wx = _seenWeather;
        _sky = _seenSky == "dawn" ? &DAWN : _seenSky == "dusk" ? &DUSK : _seenSky == "night" ? &NIGHT : &DAY;
        _deck = _wx == "CLOUDY" || _wx == "RAIN" || _wx == "TSTORM" || _wx == "SLEET" || _wx == "SNOW";

        const double grey = _sky == &NIGHT ? 0 : _wx == "TSTORM" ? .5 : _wx == "FOG" ? .35
            : _wx == "CLOUDY" || _wx == "RAIN" ? .3 : _wx == "SLEET" ? .2 : _wx == "SNOW" ? .15 : 0;
        for (int y = TOP; y < H; ++y)
            for (int x = 0; x < W; ++x)
                px(x, y, mix(mix(_sky->top, _sky->bottom, (y - TOP) / 24.0), {44, 50, 66}, grey));
        if (!_deck && _wx != "FOG" && _sky != &NIGHT) {
            const int cx = _sky == &DAY ? 63 : _sky == &DAWN ? 4 : 59, cy = _sky == &DAY ? 7 : 25, r = _sky == &DAY ? 5 : 4;
            for (int y = std::max(TOP, cy - r - 5); y < H; ++y)
                for (int x = 0; x < W; ++x) {
                    const double d = std::hypot(x - cx, y - cy);
                    if (d > r && d < r + 5)
                        for (int j = 0; j < 3; ++j)
                            _px[y * W + x][j] += Color{150, 90, 10}[j] * (1 - (d - r) / 5) * .5;
                }
            disc(cx, cy, r, [r](int x, int y) { return mix({255, 225, 90}, {255, 190, 30}, std::min(1.0, std::hypot(x, y) / r)); });
        }
        _base = _px;

        // A cast can have its own version for rough weather, for snow and for dark rooms.
        const std::string mood = _wx == "SNOW" ? "_snow" : _wx == "SLEET" || _wx == "TSTORM" || _wx == "WINDY" ? "_rough" : "";
        const std::string dark = _sky == &NIGHT ? "_night" : "";
        try {
            for (const std::string& name : {_cast + mood + dark, _cast + mood, _cast + dark, _cast}) {
                const auto file = ScenePlayer::path(_cfg, name);
                if (name != _cast && !std::filesystem::exists(file)) continue;
                _scene.load(file);
                break;
            }
        } catch (const std::exception& e) {
            std::cerr << "[layers] " << _cast << ": " << e.what() << "\n";
            _scene.clear();
        }
    }

    void compose(long long ms) {
        const std::string& weather = _animator.skyWeather.empty() ? _animator.condition : _animator.skyWeather;
        if (_seenSky != _animator.sky || _seenWeather != weather) refresh();
        const double t = ms % 14400000 / 1000.0;
        _px = _base;
        behind(t);

        _hit.fill(H);
        _scene.seek(ms);
        if (_scene.ready() && _scene.width == W && _scene.height == H - TOP)
            for (int y = TOP, i = 0; y < H; ++y)
                for (int x = 0; x < W; ++x, ++i)
                    if (const std::uint8_t* c = _scene.pixel(i)) {
                        _px[y * W + x] = {double(c[0]), double(c[1]), double(c[2])};
                        _hit[x] = std::min(_hit[x], y);
                    }
        front(t);
    }

    // ── Behind the characters ──────────────────────────────────────────────
    void behind(double t) {
        const bool night = _sky == &NIGHT;
        if (!_deck && _wx != "FOG" && night) {
            for (int i = 0; i < 16; ++i) {
                const double v = 95 + 140 * (.5 + .5 * std::sin(t * (.6 + hash(i + 9) * 1.5) + i * 2));
                px(std::floor(hash(i * 3 + 9) * 64), 8 + std::floor(hash(i * 7 + 9) * 17), {v, v, v});
            }
            disc(56, 12, 3, [](int x, int y) {
                return (x + 1) * (x + 1) + (y - 1) * (y - 1) < 2 || (x == 2 && y == -1) ? Color{165, 165, 150} : Color{235, 235, 205};
            });
        }
        if (_wx == "PARTLYCLOUDY" || _wx == "WINDY") {
            const bool windy = _wx == "WINDY";
            const Color w = night ? NIGHT.cloud : Color{205, 210, 225}, g = night ? Color{22, 26, 124} : Color{118, 126, 152};
            const Color* edge = night ? &NIGHT.edge : nullptr;
            const double s = windy ? 9 : 1.6;
            art(PUFF_BIG, mod(40 + t * s, 92) - 17, 8, w, g, edge);
            art(PUFF_SMALL, mod(4 + t * s * .7, 80) - 8, 15, w, g, edge);
            if (!windy) art(PUFF_MID, mod(74 + t * s * .8, 92) - 11, 10, w, g, edge);
        } else if (_deck) {
            if (_wx == "TSTORM") storm(t);
            else {
                deck(t, _wx == "CLOUDY" ? 16 : 13, 7, 8, 1.6, 5, _sky->cloud, _sky->edge);
                deck(t, 10, 5, 7, 2.6, 23, night ? _sky->cloud : mix(_sky->cloud, _sky->edge, .35), _sky->edge);
            }
        } else if (_wx != "FOG") {
            clear(t, night);
        }
    }

    // A V of geese every 15 seconds, timed to fly between Santa's two passes.
    // At night, shooting stars and a plane.
    void clear(double t, bool night) {
        if (night) {
            const double n = std::floor(t / 6), a = t - n * 6;
            if (a < .9)
                for (int i = 11; i >= 0; --i) {
                    const double v = i < 4 ? 245 : 150;
                    px(hash(n) * 30 + 4 + a * 34 - i, 8 + a * 5 - i * .15, {v, v, v});
                }
            const double x = 68 - mod(t * 3.2 + 30, 84);
            px(x, 14, {150, 150, 150});
            if (mod(t, 1.2) < .25) { px(x - 1, 14, {255, 40, 40}); px(x + 1, 14, {255, 255, 255}); }
            return;
        }
        const double n = std::floor((t - 11.3) / 15), a = t - 11.3 - n * 15;
        if (a > 6.6) return;
        const bool back = mod(n, 2) == 1;
        const Color c = _sky == &DAY ? Color{235, 238, 245} : Color{255, 214, 170};
        static const int ROW[5] = {-3, -2, 0, 2, 4}, WING[4] = {0, 1, 2, 1};
        for (int i = -2; i <= 2; ++i) {
            const int d = std::abs(i);
            const double x = -3 + a * 14.5 - d * 6;
            art(GOOSE[WING[static_cast<long long>(std::floor(t * 6 + d * .5)) % 4]], back ? 61 - x : x, 10 + ROW[i + 2], c, c);
        }
    }

    // A cloud deck, filled from the top down to a bumpy lower edge.
    void deck(double t, double bottom, double r, double gap, double speed, int seed, const Color& fill, const Color& edge) {
        const double s = t * speed;
        for (int x = 0; x < W; ++x) {
            double low = -9;
            const double first = std::floor((x + s - r) / gap);
            for (int j = 0; j <= std::ceil(2 * r / gap) + 1; ++j) {
                const double k = first + j, dx = x + s - k * gap - hash(k + seed) * 2;
                if (std::abs(dx) < r) low = std::max(low, bottom - r + hash(k * 3 + seed) * 3 - 1 + std::sqrt(r * r - dx * dx));
            }
            const int end = round_(low);
            for (int y = TOP; y <= end; ++y) px(x, y, y == end ? edge : fill);
        }
    }

    // Two quick flickers of lightning, then a fade.
    void storm(double t) {
        const double n = std::floor(t / 4.3), a = t - n * 4.3;
        const double k = a < .1 ? 1 : a < .18 ? .25 : a < .34 ? .9 : a < .9 ? .5 * (1 - (a - .34) / .56) : 0;
        if (_sky == &NIGHT) {
            const bool lit = k > .4;
            if (lit) for (Color& c : _px) c[2] = std::min(255.0, c[2] + 100);
            deck(t, 14, 7, 8, 3, 5, lit ? Color{70, 74, 200} : _sky->cloud, lit ? Color{235, 235, 255} : _sky->edge);
        } else {
            if (k > 0) for (Color& c : _px) for (double& v : c) v = std::min(255.0, v + 70 * k);
            deck(t, 14, 7, 8, 3, 5, mix(_sky->cloud, {20, 22, 34}, .4), _sky->edge);
        }
        if (!(a < .1 || (a > .18 && a < .36))) return;
        const Color c{255, 250, 190}, side = mix({60, 60, 120}, c, .55);
        int x = 8 + static_cast<int>(hash(n) * 46);
        for (int y = TOP + 3; y <= 30; ++y) {
            const double s = hash(n * 13 + y);
            x += s > .62 ? 1 : s < .3 ? -1 : 0;
            px(x, y, c);
            px(x + (s > .5 ? 1 : -1), y, side);
        }
    }

    // ── In front of the characters. Rain and sleet land on whatever they meet. ──
    int hit(int x) const { return _hit[static_cast<int>(mod(x, W))]; }

    void front(double t) {
        if (_wx == "RAIN" || _wx == "TSTORM") {
            const bool heavy = _wx == "TSTORM";
            const double slant = heavy ? .5 : .2;
            for (int i = 0; i < (heavy ? 58 : 42); ++i) {
                const double y = 6 + mod(t * (28 + hash(i) * 12) + hash(i + 50) * 60, 34);
                const int x = round_(mod(hash(i + 9) * 64 - y * slant, 64)), g = hit(x);
                if (y < g) { px(x, y, {120, 175, 255}); px(x + slant, y - 1, {70, 105, 165}); }
                else if (y < g + 4) { px(x - 1, g - 1, {150, 190, 245}); px(x + 1, g - 1, {150, 190, 245}); }
            }
        } else if (_wx == "SLEET") {
            for (int i = 0; i < 46; ++i) {
                const double fall = t * (30 + hash(i) * 12) + hash(i + 50) * 60, y = 6 + mod(fall, 36);
                const int x = round_(mod(hash(i + 9) * 64 + std::floor(fall / 36) * 23 - y * .45, 64)), g = hit(x);
                if (y < g) { px(x, y, {225, 240, 255}); if (i % 3) px(x + .6, y - 1, {120, 165, 215}); }
                else if (y - g < 9) px(x + (i % 2 ? 1 : -1) * (y - g) * .45, g - 1 - std::sin((y - g) / 9 * 3.14) * 3, {205, 230, 255});
            }
        } else if (_wx == "SNOW") {
            for (int x = 0; x < W; ++x) if (_hit[x] >= 24 && _hit[x] < H) px(x, _hit[x], {225, 232, 245});
            for (int i = 0; i < 40; ++i) {
                const int x = round_(mod(hash(i) * 64 + std::sin(t * .9 + i) * 2.5, 64));
                const double y = 7 + mod(hash(i + 40) * 25 + t * (3.5 + hash(i + 9) * 3), 25);
                if (y < hit(x)) px(x, y, i % 3 ? Color{225, 225, 225} : Color{150, 160, 180});
            }
        } else if (_wx == "FOG") {
            const bool night = _sky == &NIGHT;  // solid wisps, as a thin haze would not show
            const Color c = night ? Color{170, 175, 215} : Color{128, 134, 146};
            for (int band = 2; band < 8; ++band)
                for (int x = 0; x < W; ++x) {
                    const double b = std::sin(x * .11 + t * (band % 2 ? -.4 : .5) + band * 2) * .5 + .5;
                    for (int y = std::max(9, band * 4); y < band * 4 + 4; ++y) {
                        if (night && (b < .55 || y % 4 > 1)) continue;
                        Color& p = _px[y * W + x];
                        p = mix(p, c, night ? .75 : (.2 + .5 * b) * (y % 4 == 3 ? .6 : 1) * std::min(1.0, (y - 7) / 9.0));
                    }
                }
        } else if (_wx == "WINDY") {
            for (int i = 0; i < 5; ++i) {
                const double x = mod(t * (30 + i * 5) + hash(i) * 110, 110) - 20;
                for (int j = 0; j < 7; ++j) px(x + j, 9 + i * 5 + round_(std::sin(t + i)), {130, 150, 185});
            }
            for (int i = 0; i < 7; ++i) {
                const double x = mod(t * (17 + hash(i) * 12) + hash(i + 3) * 80, 80) - 8, y = 12 + hash(i + 7) * 17 + std::sin(t * 4 + i * 2) * 2;
                px(x, y, {235, 150, 40});
                px(x + 1, y + static_cast<long long>(t * 8 + i) % 2, {200, 90, 30});
            }
        }
    }
};
}  // namespace

extern "C" std::unique_ptr<Animation> create_layers(
    int, int, const nlohmann::json& cfg, WeatherAnimator* animator) {
    return std::make_unique<LayersAnimation>(cfg, *animator);
}
