#pragma once

#include "contract.hpp"

namespace sneakpeek {

using namespace cli_contract;
using Text = std::string_view;
using Integer = std::int64_t;

struct SneakPeek final : Commands {
    Response run_static_from_image(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text>,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>) override;

    Response run_static_from_video(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>,
        arg_timestamp<double>) override {
        return unavailable(type);
    }

    Response run_static_from_document(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>,
        arg_page_number<Integer>) override {
        return unavailable(type);
    }

    Response run_animated_from_video(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>,
        arg_start_time<double>, arg_end_time<double>, arg_cut_count<Integer>, arg_cut_duration<double>,
        arg_frames_per_second<Integer>) override {
        return unavailable(type);
    }

    Response run_animated_from_document(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>,
        arg_page_number<Integer>, arg_page_count<Integer>, arg_page_duration<double>) override {
        return unavailable(type);
    }

    Response run_contact_sheet_from_video(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_tile_width<Integer>, arg_tile_height<Integer>, arg_fit<Text>, arg_quality<Integer>,
        arg_tile_rows<Integer>, arg_tile_columns<Integer>, arg_include_timestamps<bool>) override {
        return unavailable(type);
    }

    Response run_sprite_sheet_from_video(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_tile_width<Integer>, arg_tile_height<Integer>, arg_fit<Text>, arg_quality<Integer>,
        arg_tile_rows<Integer>, arg_tile_columns<Integer>, arg_sampling_interval<double>) override {
        return unavailable(type);
    }

    Response run_waveform_image_from_audio(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_width<Integer>, arg_height<Integer>, arg_quality<Integer>, arg_start_time<double>,
        arg_end_time<double>, arg_waveform_color<Text>, arg_background_color<Text>) override {
        return unavailable(type);
    }

    Response run_waveform_data_from_audio(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_start_time<double>, arg_end_time<double>, arg_waveform_points<Integer>) override {
        return unavailable(type);
    }

    Response run_sample_from_audio(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_start_time<double>, arg_end_time<double>, arg_bitrate<Integer>, arg_cut_count<Integer>,
        arg_cut_duration<double>) override {
        return unavailable(type);
    }

    Response run_artwork_from_audio(
        arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>, arg_type<Text> type,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>) override {
        return unavailable(type);
    }

private:
    static Response unavailable(arg_type<Text> type) {
        return Response::failure(ErrorId::HelperUnavailable,
                                 "No renderer is available for " + std::string(type.value) + " in this build.");
    }
};

}
