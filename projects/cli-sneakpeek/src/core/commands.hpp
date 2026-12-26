#pragma once

#include "contract.hpp"

namespace sneakpeek {

using namespace cli_contract;
using Text = std::string_view;
using Integer = std::int64_t;
using Dimension = std::variant<Integer, Text>;

struct SneakPeek final : Commands {
    int run_mcp(const cli_contract::detail::Json& launch) override;

    Response run_static_from_image(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_width<Dimension>, arg_height<Dimension>, arg_fit<Text>, arg_quality<Integer>) override;

    Response run_static_from_video(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_width<Dimension>, arg_height<Dimension>, arg_fit<Text>, arg_quality<Integer>,
        arg_timestamp<double>) override;

    Response run_static_from_document(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>,
        arg_page_number<Integer>) override;

    Response run_animated_from_video(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_width<Dimension>, arg_height<Dimension>, arg_fit<Text>, arg_quality<Integer>,
        arg_start_time<double>, arg_end_time<double>, arg_cut_count<Integer>, arg_cut_duration<double>,
        arg_frames_per_second<Integer>) override;

    Response run_animated_from_document(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>,
        arg_page_number<Integer>, arg_page_count<Integer>, arg_page_duration<double>) override;

    Response run_contact_sheet_from_video(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_tile_width<Dimension>, arg_tile_height<Dimension>, arg_fit<Text>, arg_quality<Integer>,
        arg_tile_rows<Integer>, arg_tile_columns<Integer>, arg_include_timestamps<bool>) override;

    Response run_sprite_sheet_from_video(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_tile_width<Dimension>, arg_tile_height<Dimension>, arg_fit<Text>, arg_quality<Integer>,
        arg_tile_rows<Integer>, arg_tile_columns<Integer>, arg_sampling_interval<double>) override;

    Response run_waveform_image_from_audio(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_width<Integer>, arg_height<Integer>, arg_quality<Integer>, arg_start_time<double>,
        arg_end_time<double>, arg_waveform_color<Text>, arg_background_color<Text>) override;

    Response run_waveform_data_from_audio(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_start_time<double>, arg_end_time<double>, arg_waveform_points<Integer>) override;

    Response run_sample_from_audio(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_start_time<double>, arg_end_time<double>, arg_bitrate<Integer>, arg_cut_count<Integer>,
        arg_cut_duration<double>) override;

    Response run_artwork_from_audio(
        arg_operation<Text>, arg_input<Text>, arg_output<Text>, arg_overwrite_output<bool>,
        arg_width<Integer>, arg_height<Integer>, arg_fit<Text>, arg_quality<Integer>) override;
};

}
