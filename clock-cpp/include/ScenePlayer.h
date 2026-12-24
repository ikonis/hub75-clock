#pragma once
// Reads and plays the pre-drawn files made by tools/scenes/bake.js.
//
// The position comes from the system clock, not from a frame counter. Both
// clocks therefore show the same moment, whatever their frame rates, and a
// 120 second scene always starts on an even minute.
//
// File layout, little endian:
//   "SCN1" or "SCN2", u8 width, u8 height, u8 fps, u8 palette size - 1, u16 frame
//   count, palette as RGB triples, then per frame a u16 byte count and that many
//   bytes of runs: skip, length, `length` palette indexes. The first frame is
//   complete, later ones hold only what changed.
//   In SCN2, palette entry 0 is see-through.
#include <algorithm>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <nlohmann/json.hpp>
#include <stdexcept>
#include <string>
#include <vector>

class ScenePlayer {
public:
    // A name, never a path: themes can be chosen over MQTT.
    static std::filesystem::path path(const nlohmann::json& cfg, const std::string& name) {
        if (name.empty() || name.find_first_of("/\\") != std::string::npos)
            throw std::runtime_error("bad scene name");
        std::string dir = "/etc/hub75-clock/scenes";
        if (cfg.contains("animations") && cfg["animations"].is_object())
            dir = cfg["animations"].value("scenes_dir", dir);
        return std::filesystem::path(dir) / (name + ".scene");
    }

    // Checks every run once here, so that playing needs no checks.
    void load(const std::filesystem::path& file) {
        clear();
        std::ifstream in(file, std::ios::binary);
        if (!in) throw std::runtime_error("cannot open " + file.string());
        _data.assign(std::istreambuf_iterator<char>(in), {});
        const std::string magic(_data.begin(), _data.begin() + std::min<std::size_t>(4, _data.size()));
        if (_data.size() < HEADER_SIZE || (magic != "SCN1" && magic != "SCN2"))
            throw std::runtime_error("not a scene file");
        _seeThrough = magic == "SCN2";
        width  = _data[4];
        height = _data[5];
        _fps   = _data[6];
        const std::size_t colors = _data[7] + 1u, count = u16(8);
        const std::size_t total = static_cast<std::size_t>(width) * height;
        if (total == 0 || _fps == 0 || count == 0) throw std::runtime_error("empty scene");
        _pixels.assign(total, 0);

        std::vector<Span> frames;
        std::size_t at = HEADER_SIZE + colors * 3;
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
            frames.push_back(span);
        }
        _frames = std::move(frames);
    }

    void clear() { _frames.clear(); _shown = NONE; }
    long long milliseconds() const { return static_cast<long long>(_frames.size()) * 1000 / _fps; }
    bool ready() const { return _shown != NONE; }

    // Moves to the frame for this moment, in milliseconds.
    void seek(long long ms) {
        if (_frames.empty()) return;
        const auto target = static_cast<std::size_t>(ms * _fps / 1000 % static_cast<long long>(_frames.size()));
        if (target < _shown || _shown == NONE) apply(0);
        while (_shown < target) apply(_shown + 1);
    }

    // The colour of pixel i, or nullptr where the scene is see-through.
    const std::uint8_t* pixel(std::size_t i) const {
        return _seeThrough && _pixels[i] == 0 ? nullptr : &_data[HEADER_SIZE + _pixels[i] * 3u];
    }

    int width = 0, height = 0;

private:
    static constexpr std::size_t HEADER_SIZE = 10, NONE = static_cast<std::size_t>(-1);
    struct Span { std::size_t begin, end; };

    int _fps = 1;
    bool _seeThrough = false;
    std::size_t _shown = NONE;
    std::vector<std::uint8_t> _data, _pixels;
    std::vector<Span> _frames;

    std::size_t u16(std::size_t at) const { return _data[at] | _data[at + 1] << 8; }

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
