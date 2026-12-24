#include "diff.hpp"
#include <opencv2/calib3d.hpp>
#include <opencv2/features2d.hpp>
#include <opencv2/imgproc.hpp>

namespace look {
namespace {
using cv::Mat;
using cv::Rect;
using cv::Size;

Mat gray(const Mat &m) {
    Mat result;
    cv::cvtColor(m, result, cv::COLOR_RGBA2GRAY);
    return result;
}
struct Alignment {
    Mat forward, inverse, aligned, valid;
};

// The fallback covers ordinary resolution changes. A feature transform is
// accepted only if supported by consistent landmarks and lower pixel error.
Alignment align(const Mat &a, const Mat &b) {
    Alignment out;
    out.forward = (cv::Mat_<double>(2, 3) << double(a.cols) / b.cols, 0, 0, 0, double(a.rows) / b.rows, 0);
    out.valid = Mat(a.size(), CV_8U, cv::Scalar(255));
    cv::resize(b, out.aligned, a.size(), 0, 0, cv::INTER_AREA);
    Mat reference = gray(a), delta;
    cv::absdiff(reference, gray(out.aligned), delta);
    const double base = cv::mean(delta)[0];
    if (base > 4 && min({a.rows, a.cols, b.rows, b.cols}) >= 32) {
        auto sift = cv::SIFT::create(900);
        Mat x, y;
        vector<cv::KeyPoint> ka, kb;
        sift->detectAndCompute(reference, cv::noArray(), ka, x);
        sift->detectAndCompute(gray(b), cv::noArray(), kb, y);
        vector<vector<cv::DMatch>> pairs;
        if (!x.empty() && !y.empty())
            cv::BFMatcher(cv::NORM_L2).knnMatch(y, x, pairs, 2);
        vector<cv::Point2f> src, dest;
        for (auto &p : pairs)
            if (p.size() == 2 && p[0].distance < .72 * p[1].distance) {
                src.push_back(kb[p[0].queryIdx].pt);
                dest.push_back(ka[p[0].trainIdx].pt);
            }
        if (src.size() >= 6) {
            Mat inliers;
            Mat transform = cv::estimateAffinePartial2D(src, dest, inliers, cv::RANSAC, 2.5);
            if (!transform.empty() && cv::countNonZero(inliers) >= max(6, int(.4 * src.size())) &&
                cv::checkRange(transform)) {
                Mat valid, projected;
                cv::warpAffine(Mat(b.size(), CV_8U, cv::Scalar(255)), valid, transform, a.size(),
                               cv::INTER_NEAREST);
                auto fraction = double(cv::countNonZero(valid)) / a.total();
                double ratio = abs(cv::determinant(transform(Rect(0, 0, 2, 2)))) * b.total() / a.total();
                if (fraction >= .25 && ratio >= .2 && ratio <= 5) {
                    cv::warpAffine(b, projected, transform, a.size(), cv::INTER_LINEAR);
                    cv::absdiff(reference, gray(projected), delta);
                    if (cv::mean(delta, valid)[0] < base * .8) {
                        out.forward = transform;
                        out.aligned = projected;
                        out.valid = valid;
                    }
                }
            }
        }
    }
    cv::invertAffineTransform(out.forward, out.inverse);
    return out;
}

Rect mapBox(const Rect &r, const Mat &map, const Size &bounds) {
    vector<cv::Point2f> corners = {{float(r.x), float(r.y)},
                                   {float(r.br().x), float(r.y)},
                                   {float(r.x), float(r.br().y)},
                                   {float(r.br().x), float(r.br().y)}};
    vector<cv::Point2f> projected;
    cv::transform(corners, projected, map);
    // Rect uses exclusive end coordinates. boundingRect would include the
    // last point and enlarge the right side even under an identity transform.
    cv::Point2f lo = projected.front(), hi = lo;
    for (const auto &p : projected) {
        lo.x = min(lo.x, p.x);
        lo.y = min(lo.y, p.y);
        hi.x = max(hi.x, p.x);
        hi.y = max(hi.y, p.y);
    }
    return Rect(cv::Point(cvFloor(lo.x), cvFloor(lo.y)), cv::Point(cvCeil(hi.x), cvCeil(hi.y))) &
           Rect({}, bounds);
}
Region normalize(const Rect &r, const Size &size) {
    return {double(r.x) / size.width, double(r.y) / size.height, double(r.width) / size.width,
            double(r.height) / size.height};
}
// Estimate a single color transform only when a change is widespread.
// A small local change (such as a missing star) must not train the transform.
void compensate(Mat &first, Mat &second, const Mat &valid) {
    using Pixel = cv::Vec4d;
    vector<pair<Pixel, Pixel>> samples;
    const int step = max(1, int(sqrt(first.total() / 12000.)));
    auto error = [](const Pixel &a, const Pixel &b) {
        double e = 0;
        for (int c = 0; c < 3; c++)
            e = max(e, abs(clamp(a[c], 0., 255.) - b[c]));
        return e;
    };
    size_t changed = 0;
    double base = 0;
    for (int y = 0; y < first.rows; y += step) {
        const auto a = first.ptr<cv::Vec4b>(y), b = second.ptr<cv::Vec4b>(y);
        for (int x = 0; x < first.cols; x += step) {
            if (!valid.at<uint8_t>(y, x) || a[x][3] != 255 || b[x][3] != 255)
                continue;
            samples.emplace_back(a[x], b[x]);
            double e = error(a[x], b[x]);
            changed += e >= 8;
            base += min(40., e);
        }
    }
    if (samples.size() < 32 || changed * 4 < samples.size())
        return;
    // Try both directions because a brightness adjustment can clip highlights.
    // Fit on RGB plus the alpha column as offset. Leave alpha unchanged.
    using Transform = cv::Matx44d;
    double best = base * .5;
    Mat *source = nullptr;
    Transform transform;
    for (bool reverse : {false, true}) {
        auto fit = Transform::eye();
        for (int pass = 0; pass < 2; pass++) {
            auto xx = Transform::eye() * (samples.size() * 4.);
            auto yx = xx;
            for (auto &[a, b] : samples) {
                auto &x = reverse ? b : a, &y = reverse ? a : b;
                if (max({y[0], y[1], y[2]}) >= 250 || min({y[0], y[1], y[2]}) <= 5 ||
                    (pass && error(fit * x, y) > 12))
                    continue;
                xx += x * x.t();
                yx += y * x.t();
            }
            fit = yx * xx.inv(cv::DECOMP_SVD);
            for (int c = 0; c < 4; c++)
                fit(3, c) = c == 3;
        }
        double cost = 0;
        for (auto &[a, b] : samples)
            cost += min(40., reverse ? error(fit * b, a) : error(fit * a, b));
        if (cost < best) {
            source = reverse ? &second : &first;
            transform = fit;
            best = cost;
        }
    }
    if (source) {
        Mat transformed;
        cv::transform(*source, transformed, transform);
        *source = transformed;
    }
}

// Suppress defocus and downsampling halos only if one blur radius improves
// agreement over the whole common area. Never smooth the cached originals.
void matchBlur(Mat &sharp, const Mat &soft, const Mat &valid) {
    const auto scale = min(1., 512. / max(sharp.cols, sharp.rows));
    Size grid(max(1, int(round(sharp.cols * scale))), max(1, int(round(sharp.rows * scale))));
    Mat a, b, mask;
    cv::resize(gray(sharp), a, grid, 0, 0, cv::INTER_AREA);
    cv::resize(gray(soft), b, grid, 0, 0, cv::INTER_AREA);
    cv::resize(valid, mask, grid, 0, 0, cv::INTER_NEAREST);
    double best = .65 * cv::norm(a, b, cv::NORM_L1, mask), radius = 0;
    for (double sigma : {1.5, 3., 5., 8.}) {
        Mat test;
        cv::GaussianBlur(a, test, Size(), sigma * scale);
        auto error = cv::norm(test, b, cv::NORM_L1, mask);
        if (error < best) {
            best = error;
            radius = sigma;
        }
    }
    if (radius)
        cv::GaussianBlur(sharp, sharp, Size(), radius);
}

vector<Rect> localEdits(const Mat &first, const Alignment &reg, double sharpnessA, double sharpnessB) {
    Mat sourceA = first, sourceB = reg.aligned;
    compensate(sourceA, sourceB, reg.valid);
    Mat a, b;
    cv::GaussianBlur(sourceA, a, Size(5, 5), 1);
    cv::GaussianBlur(sourceB, b, Size(5, 5), 1);
    if (sharpnessA > 1.6 * sharpnessB)
        matchBlur(a, b, reg.valid);
    if (sharpnessB > 1.6 * sharpnessA)
        matchBlur(b, a, reg.valid);
    Mat diff, mask;
    cv::absdiff(a, b, diff);
    cv::inRange(diff, cv::Scalar::all(0), cv::Scalar::all(21), mask);
    cv::bitwise_not(mask, mask);
    Mat valid;
    cv::erode(reg.valid, valid, cv::Mat(), cv::Point(-1, -1), 3);
    cv::bitwise_and(mask, valid, mask);
    cv::medianBlur(mask, mask, 3);
    int minArea = max(6, int(a.total() / 110000));
    int count = cv::countNonZero(mask);
    if (count < minArea || count > cv::countNonZero(valid) * .55)
        return {};
    // Join small fragments of the same edit without enveloping separate edits.
    int gap = clamp(int(round(min(a.rows, a.cols) / 160.)), 1, 8);
    Mat joined;
    cv::dilate(mask, joined, cv::Mat(), cv::Point(-1, -1), gap);
    Mat components, stats, centers;
    int n = cv::connectedComponentsWithStats(joined, components, stats, centers);
    vector<int> weights(n);
    for (int y = 0; y < mask.rows; y++) {
        auto m = mask.ptr<uint8_t>(y);
        auto indices = components.ptr<int>(y);
        for (int x = 0; x < mask.cols; x++)
            if (m[x])
                ++weights[indices[x]];
    }
    vector<pair<int, Rect>> ranked;
    for (int i = 1; i < n; i++) {
        if (weights[i] < minArea)
            continue;
        Rect r(stats.at<int>(i, 0), stats.at<int>(i, 1), stats.at<int>(i, 2), stats.at<int>(i, 3));
        if (r.area() > .80 * a.total()) {
            continue;
        }
        ranked.emplace_back(weights[i], r);
    }
    stable_sort(ranked.begin(), ranked.end(), [](auto &x, auto &y) { return x.first > y.first; });
    vector<Rect> out;
    for (auto &[weight, r] : ranked) {
        if (out.size() == 64)
            break;
        auto padding = max(2, gap);
        r = (r + Size(2 * padding, 2 * padding) - cv::Point(padding, padding)) & Rect({}, first.size());
        if (r.area() > .80 * a.total())
            continue;
        if (none_of(out.begin(), out.end(), [&](auto &p) { return (p & r).area() > .85 * r.area(); }))
            out.push_back(r);
    }
    return out;
}

} // namespace

// Measure every file at the same display scale. Unpremultiply visible
// pixels and weight by opacity so transparent RGB cannot affect the scores.
void measure(Image &im) {
    const double scale = 512.0 / max(im.width, im.height);
    const Size size(max(1, int(round(im.width * scale))), max(1, int(round(im.height * scale))));
    Mat small, luma(size, CV_32F);
    cv::resize(Mat(im.height, im.width, CV_8UC4, im.rgba.data()), small, size, 0, 0,
               scale < 1 ? cv::INTER_AREA : cv::INTER_LINEAR);
    double total = 0, sum = 0, squares = 0, sat = 0;
    for (int y = 0; y < small.rows; ++y) {
        auto row = small.ptr<cv::Vec4b>(y);
        auto out = luma.ptr<float>(y);
        for (int x = 0; x < small.cols; ++x) {
            const auto &pixel = row[x];
            double alpha = pixel[3];
            double value = alpha ? (.2126 * pixel[0] + .7152 * pixel[1] + .0722 * pixel[2]) / alpha : 0;
            out[x] = value;
            total += alpha;
            sum += alpha * value;
            squares += alpha * value * value;
            auto high = max({pixel[0], pixel[1], pixel[2]}), low = min({pixel[0], pixel[1], pixel[2]});
            if (high)
                sat += alpha * (high - low) / high;
        }
    }
    im.transparency = 100 * (1 - total / (255 * small.total()));
    if (!total)
        return;
    im.brightness = 100 * sum / total;
    im.contrast = 100 * sqrt(max(0., squares / total - pow(sum / total, 2)));
    im.saturation = 100 * sat / total;
    // Normalize edge energy by contrast so increasing exposure alone does
    // not imply sharper edges. Floor the divisor on nearly flat images.
    Mat lap, alpha;
    cv::Laplacian(luma, lap, CV_32F);
    cv::extractChannel(small, alpha, 3);
    cv::erode(alpha, alpha, Mat());
    double rms = cv::norm(lap, cv::NORM_L2, alpha) / sqrt(max(1, cv::countNonZero(alpha)));
    im.sharpness = 10000 * rms / max(2., im.contrast);
}

vector<pair<Region, Region>> changes(const Image &a, const Image &b) {
    // OpenCV's data constructor takes a mutable pointer even for read-only inputs.
    const Mat first(a.height, a.width, CV_8UC4, const_cast<uint8_t *>(a.rgba.data()));
    const Mat second(b.height, b.width, CV_8UC4, const_cast<uint8_t *>(b.rgba.data()));
    auto alignment = align(first, second);
    vector<pair<Region, Region>> result;
    for (auto &r : localEdits(first, alignment, a.sharpness, b.sharpness)) {
        auto other = mapBox(r, alignment.inverse, second.size());
        if (!other.empty() && other.area() <= .80 * second.total())
            result.emplace_back(normalize(r, first.size()), normalize(other, second.size()));
    }
    return result;
}
} // namespace look
