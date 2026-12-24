// Now and then somebody crosses the scene: a jet, a bee, a UFO after a cow.
//
// Theme entry, after the scene: { "name": "visitors", "clips": ["jet", "bee"] }
//
// Time is cut into slots of 40 seconds. The number of the slot decides whether anyone
// comes, who, when, and from which side, so both clocks show the same visitor together.
// Each clip is a see-through scene file, scenes/visit_<name>.scene, read when its turn comes.
#include "Animation.h"
#include "ScenePlayer.h"
#include "WeatherAnimator.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <iostream>
#include <memory>

namespace {
constexpr long long SLOT = 40000;  // milliseconds

double chance(long long slot, int k) {
    const double s = std::sin((double(slot % 100000) * 7.31 + k) * 127.1 + 311.7) * 43758.5453;
    return s - std::floor(s);
}

class VisitorsAnimation : public Animation {
public:
    VisitorsAnimation(const nlohmann::json& cfg, const WeatherAnimator& animator)
        : _cfg(cfg), _top(animator.animTop) {
        const auto& cameo = cfg.at("_cameo");
        _clips = names(cameo, "clips");
        _neverMirrored = names(cameo, "never_mirrored");
    }

    void update() override {
        using namespace std::chrono;
        const long long ms = duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count();
        if (ms / SLOT != _slot) invite(ms / SLOT);
        const long long at = ms % SLOT - _start;
        _here = _length > 0 && at >= 0 && at < _length;
        if (_here) _scene.seek(at);
    }

    void draw(rgb_matrix::FrameCanvas* canvas) override {
        if (!_here || !_scene.ready()) return;
        for (int y = 0, i = 0; y < _scene.height; ++y)
            for (int x = 0; x < _scene.width; ++x, ++i)
                if (const std::uint8_t* c = _scene.pixel(i))
                    render::SetPixel(canvas, _mirrored ? _scene.width - 1 - x : x, _top + y, c[0], c[1], c[2]);
    }

    bool isDone() const override { return false; }
    const std::string& name() const override { static const std::string n = "visitors"; return n; }
    const std::string& layer() const override { static const std::string l = "foreground"; return l; }
    bool persistent() const override { return true; }

private:
    nlohmann::json _cfg;
    int _top;
    std::vector<std::string> _clips, _neverMirrored;
    ScenePlayer _scene;
    long long _slot = -1, _start = 0, _length = 0;
    bool _mirrored = false, _here = false;

    static std::vector<std::string> names(const nlohmann::json& cameo, const char* key) {
        std::vector<std::string> out;
        if (cameo.contains(key) && cameo[key].is_array())
            for (const auto& n : cameo[key])
                if (n.is_string()) out.push_back(n.get<std::string>());
        return out;
    }

    void invite(long long slot) {
        _slot = slot;
        _length = 0;
        _scene.clear();
        if (_clips.empty() || chance(slot, 1) > .8) return;
        const std::string& who = _clips[std::min(_clips.size() - 1, std::size_t(chance(slot, 2) * _clips.size()))];
        try {
            _scene.load(ScenePlayer::path(_cfg, "visit_" + who));
        } catch (const std::exception& e) {
            std::cerr << "[visitors] " << who << ": " << e.what() << "\n";
            _scene.clear();
            return;
        }
        _length = std::min(SLOT, _scene.milliseconds());
        _start = static_cast<long long>(chance(slot, 3) * double(SLOT - _length));
        _mirrored = chance(slot, 4) > .5
            && std::find(_neverMirrored.begin(), _neverMirrored.end(), who) == _neverMirrored.end();
    }
};
}  // namespace

extern "C" std::unique_ptr<Animation> create_visitors(
    int, int, const nlohmann::json& cfg, WeatherAnimator* animator) {
    return std::make_unique<VisitorsAnimation>(cfg, *animator);
}
