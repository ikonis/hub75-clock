// Plays a pre-drawn scene that covers the whole area below the top row.
//
// Theme entry: { "name": "scene", "scene": "balloon" }  ->  scenes/balloon.scene
#include "Animation.h"
#include "ScenePlayer.h"
#include "WeatherAnimator.h"

#include <chrono>
#include <iostream>
#include <memory>

namespace {
class SceneAnimation : public Animation {
public:
    SceneAnimation(const nlohmann::json& cfg, const WeatherAnimator& animator)
        : _top(animator.animTop) {
        std::string file;
        try {
            file = cfg.at("_cameo").at("scene").get<std::string>();
            _scene.load(ScenePlayer::path(cfg, file));
        } catch (const std::exception& e) {
            // An empty sky with the time on it beats taking the clock down.
            std::cerr << "[scene] " << file << ": " << e.what() << "\n";
            _scene.clear();
        }
    }

    void update() override {
        using namespace std::chrono;
        _scene.seek(duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count());
    }

    void draw(rgb_matrix::FrameCanvas* canvas) override {
        if (!_scene.ready()) return;
        for (int y = 0, i = 0; y < _scene.height; ++y)
            for (int x = 0; x < _scene.width; ++x, ++i)
                if (const std::uint8_t* c = _scene.pixel(i))
                    render::SetPixel(canvas, x, _top + y, c[0], c[1], c[2]);
    }

    bool isDone() const override { return false; }
    const std::string& name() const override { static const std::string n = "scene"; return n; }
    const std::string& layer() const override { static const std::string l = "foreground"; return l; }
    bool persistent() const override { return true; }

private:
    int _top;
    ScenePlayer _scene;
};
}  // namespace

extern "C" std::unique_ptr<Animation> create_scene(
    int, int, const nlohmann::json& cfg, WeatherAnimator* animator) {
    return std::make_unique<SceneAnimation>(cfg, *animator);
}
