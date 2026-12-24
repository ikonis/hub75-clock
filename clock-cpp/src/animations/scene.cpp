// Plays a pre-drawn scene that covers the whole area below the top row.
//
// Theme entry: { "name": "scene", "scene": "balloon" }  ->  scenes/balloon.scene
//
// The position comes from the system clock, not from a frame counter. Both
// clocks therefore show the same moment, whatever their frame rates, and a
// 120 second scene always starts on an even minute.
//
// File layout, little endian (written by tools/scenes/bake.js):
//   "SCN1", u8 width, u8 height, u8 fps, u8 palette size - 1, u16 frame count,
//   palette as RGB triples, then per frame a u16 byte count and that many bytes
//   of runs: skip, length, `length` palette indexes. The first frame is complete,
//   later ones hold only what changed.
#include "Animation.h"
#include "WeatherAnimator.h"

#include <chrono>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <iterator>
#include <memory>
#include <nlohmann/json.hpp>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
constexpr std::size_t HEADER_SIZE = 10;

class SceneAnimation : public Animation {
public:
    SceneAnimation(const nlohmann::json& cfg, const WeatherAnimator& animator)
        : _top(animator.animTop) {
        std::string file;
        try {
            const auto& cameo = cfg.at("_cameo");
            file = cameo.at("scene").get<std::string>();
            // A name, never a path: themes can be chosen over MQTT.
            if (file.empty() || file.find_first_of("/\\") != std::string::npos)
                throw std::runtime_error("bad scene name");
            std::string dir = "/etc/hub75-clock/scenes";
            if (cfg.contains("animations") && cfg["animations"].is_object())
                dir = cfg["animations"].value("scenes_dir", dir);
            load(std::filesystem::path(dir) / (file + ".scene"));
        } catch (const std::exception& e) {
            // An empty sky with the time on it beats taking the clock down.
            std::cerr << "[scene] " << file << ": " << e.what() << "\n";
            _frames.clear();
        }
    }

    void update() override {
        if (_frames.empty()) return;
        using namespace std::chrono;
        const auto ms = duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count();
        const auto target = static_cast<std::size_t>(ms * _fps / 1000 % static_cast<long long>(_frames.size()));
        if (target == _shown) return;
        if (target < _shown || _shown == NONE) apply(0);
        while (_shown < target) apply(_shown + 1);
    }

    void draw(rgb_matrix::FrameCanvas* canvas) override {
        if (_shown == NONE) return;
        for (int y = 0, i = 0; y < _height; ++y)
            for (int x = 0; x < _width; ++x, ++i) {
                const std::uint8_t* c = &_data[_palette + _pixels[i] * 3u];
                render::SetPixel(canvas, x, _top + y, c[0], c[1], c[2]);
            }
    }

    bool isDone() const override { return false; }
    const std::string& name() const override { static const std::string n = "scene"; return n; }
    const std::string& layer() const override { static const std::string l = "foreground"; return l; }
    bool persistent() const override { return true; }

private:
    static constexpr std::size_t NONE = static_cast<std::size_t>(-1);
    struct Span { std::size_t begin, end; };

    int _top, _width = 0, _height = 0, _fps = 1;
    std::size_t _palette = HEADER_SIZE, _shown = NONE;
    std::vector<std::uint8_t> _data, _pixels;
    std::vector<Span> _frames;

    std::size_t u16(std::size_t at) const { return _data[at] | _data[at + 1] << 8; }

    // Checks every run once here, so that playing needs no checks.
    void load(const std::filesystem::path& path) {
        std::ifstream in(path, std::ios::binary);
        if (!in) throw std::runtime_error("cannot open " + path.string());
        _data.assign(std::istreambuf_iterator<char>(in), {});
        if (_data.size() < HEADER_SIZE || std::string(_data.begin(), _data.begin() + 4) != "SCN1")
            throw std::runtime_error("not a scene file");
        _width  = _data[4];
        _height = _data[5];
        _fps    = _data[6];
        const std::size_t colors = _data[7] + 1u, count = u16(8);
        const std::size_t total = static_cast<std::size_t>(_width) * _height;
        if (total == 0 || _fps == 0 || count == 0) throw std::runtime_error("empty scene");
        _pixels.assign(total, 0);

        std::size_t at = _palette + colors * 3;
        for (std::size_t f = 0; f < count; ++f) {
            if (at + 2 > _data.size()) throw std::runtime_error("file is cut short");
            const Span span{at + 2, at + 2 + u16(at)};
            if (span.end > _data.size()) throw std::runtime_error("file is cut short");
            std::size_t pixel = 0;
            for (at = span.begin; at < span.end;) {
                if (at + 2 > span.end) throw std::runtime_error("damaged frame");
                const std::size_t length = _data[at + 1];
                pixel += _data[at] + length;
                at += 2;
                if (at + length > span.end || pixel > total) throw std::runtime_error("damaged frame");
                for (const std::size_t end = at + length; at < end; ++at)
                    if (_data[at] >= colors) throw std::runtime_error("damaged frame");
            }
            _frames.push_back(span);
        }
    }

    void apply(std::size_t frame) {
        std::size_t pixel = 0;
        for (std::size_t at = _frames[frame].begin; at < _frames[frame].end;) {
            pixel += _data[at];
            const std::size_t length = _data[at + 1];
            std::copy_n(_data.begin() + static_cast<std::ptrdiff_t>(at + 2), length,
                        _pixels.begin() + static_cast<std::ptrdiff_t>(pixel));
            pixel += length;
            at += 2 + length;
        }
        _shown = frame;
    }
};
}  // namespace

extern "C" std::unique_ptr<Animation> create_scene(
    int, int, const nlohmann::json& cfg, WeatherAnimator* animator) {
    return std::make_unique<SceneAnimation>(cfg, *animator);
}
