"""Build only the static OpenCV modules used to register and compare images."""

import os
import subprocess
import tempfile
from cmake import CMAKE_BIN_DIR
from pathlib import Path

from dependencies import BUILD, INPUTS, unpack

VERSION = "opencv-4.12.0"


def prepare_vision():
    src = BUILD / VERSION
    unpack(VERSION + ".tar.gz", src)
    cmake = Path(CMAKE_BIN_DIR) / "cmake"
    prefix = BUILD / (VERSION + "-static")
    modules = ["calib3d", "features2d", "flann", "imgproc", "core"]
    libraries = [prefix / "lib" / ("libopencv_" + m + ".a") for m in modules]
    if not all(lib.is_file() for lib in libraries):
        with tempfile.TemporaryDirectory(dir=BUILD) as work:
            # Keep the decoder surface limited to ImageIO and our bundled FFmpeg.
            disabled = """BUILD_SHARED_LIBS BUILD_TESTS BUILD_PERF_TESTS BUILD_EXAMPLES
                BUILD_opencv_apps BUILD_opencv_python3 BUILD_JAVA BUILD_OBJC
                WITH_IPP WITH_OPENCL WITH_ITT WITH_LAPACK WITH_EIGEN WITH_TBB
                WITH_VTK WITH_OPENMP WITH_JPEG WITH_TIFF WITH_PNG WITH_WEBP
                WITH_OPENEXR WITH_FFMPEG WITH_ADE WITH_PROTOBUF WITH_AVFOUNDATION
                WITH_CAROTENE WITH_KLEIDICV WITH_OBSENSOR WITH_OPENJPEG WITH_JASPER
                WITH_AVIF WITH_OPENCLAMDBLAS WITH_OPENCLAMDFFT"""
            subprocess.run(
                [
                    cmake,
                    "-S",
                    src,
                    "-B",
                    work,
                    "-G",
                    "Ninja",
                    "-DCMAKE_BUILD_TYPE=Release",
                    "-DCMAKE_OSX_DEPLOYMENT_TARGET=14.0",
                    "-DCMAKE_OSX_ARCHITECTURES=arm64",
                    "-DCMAKE_INSTALL_PREFIX=" + str(prefix),
                    "-DBUILD_LIST=" + ",".join(modules),
                    "-DENABLE_PRECOMPILED_HEADERS=OFF",
                    "-DOPENCV_DOWNLOAD_PATH=" + str(BUILD / "opencv-downloads"),
                    *["-D" + flag + "=OFF" for flag in disabled.split()],
                ],
                check=True,
            )
            subprocess.run(
                [
                    cmake,
                    "--build",
                    work,
                    "--parallel",
                    str(min(os.cpu_count() or 4, 5)),
                ],
                check=True,
            )
            subprocess.run([cmake, "--install", work], check=True)
    return prefix / "include/opencv4", libraries, src / "LICENSE"
