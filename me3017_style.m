function c = me3017_style(register)
%ME3017_STYLE Apply the ME 3017 plot style to all new MATLAB figures.
%   ME3017_STYLE() or ME3017_STYLE("data") sets course colors, line widths,
%   and fonts, with ticks and a light grid for reading values.
%   ME3017_STYLE("sketch") matches the lecture slides: axes through the
%   origin, no ticks, no box.
%   C = ME3017_STYLE(...) also returns a struct of the course colors.
%
%   The colors are generated from style/palette.json; edit that file and run
%   `python3 style/build_style.py` instead of editing them here.

if nargin < 1
    register = "data";
end

% BEGIN GENERATED PALETTE (do not edit by hand; run style/build_style.py)
c.navy = [0 48 87]/255;          % #003057
c.gold = [179 163 105]/255;      % #B3A369
c.gold_light = [225 218 195]/255; % #E1DAC3
c.gold_dark = [141 126 72]/255;  % #8D7E48
c.gold_pale = [240 237 225]/255; % #F0EDE1
c.gray = [84 88 90]/255;         % #54585A
c.gray_light = [214 219 212]/255; % #D6DBD4
c.cream = [249 246 229]/255;     % #F9F6E5
c.buzz_gold = [234 170 0]/255;   % #EAAA00
c.black = [0 0 0]/255;           % #000000
c.white = [255 255 255]/255;     % #FFFFFF
c.blue = [0 106 193]/255;        % #006AC1
c.orange = [217 83 30]/255;      % #D9531E
c.purple = [122 79 214]/255;     % #7A4FD6
c.series_gold = [158 124 0]/255; % #9E7C00
c.emphasis = [217 83 30]/255;    % #D9531E
c.correct = [46 125 50]/255;     % #2E7D32
c.slip = [198 40 40]/255;        % #C62828
c.orange_fill = [217 83 30]/255; % #D9531E
c.joint = [141 126 72]/255;      % #8D7E48
c.summer = [255 255 255]/255;    % #FFFFFF
c.glass = [61 120 173]/255;      % #3D78AD
c.road = [214 219 212]/255;      % #D6DBD4
c.road_line = [255 255 255]/255; % #FFFFFF
c.road_edge = [0 0 0]/255;       % #000000
c.series = [0 106 193; 217 83 30; 122 79 214; 158 124 0]/255;
c.curve_width = 2.5;
c.schematic_width = 2;
% END GENERATED PALETTE

set(groot, "defaultAxesColorOrder", c.series);
set(groot, "defaultLineLineWidth", c.curve_width);
set(groot, "defaultAxesFontName", "Roboto");
set(groot, "defaultTextFontName", "Roboto");
set(groot, "defaultAxesFontSize", 11);
set(groot, "defaultAxesXColor", c.navy);
set(groot, "defaultAxesYColor", c.navy);
set(groot, "defaultTextColor", c.navy);
set(groot, "defaultAxesBox", "off");
set(groot, "defaultAxesTickLabelInterpreter", "latex");
set(groot, "defaultTextInterpreter", "latex");
set(groot, "defaultLegendInterpreter", "latex");
set(groot, "defaultLegendBox", "off");

switch register
    case "data"
        set(groot, "defaultAxesXGrid", "on");
        set(groot, "defaultAxesYGrid", "on");
        set(groot, "defaultAxesGridColor", c.gray_light);
        set(groot, "defaultAxesGridAlpha", 1);
        set(groot, "defaultAxesXAxisLocation", "bottom");
        set(groot, "defaultAxesYAxisLocation", "left");
        set(groot, "defaultAxesTickLength", [0.01 0.025]);
    case "sketch"
        set(groot, "defaultAxesXGrid", "off");
        set(groot, "defaultAxesYGrid", "off");
        set(groot, "defaultAxesXAxisLocation", "origin");
        set(groot, "defaultAxesYAxisLocation", "origin");
        set(groot, "defaultAxesXColor", c.black);
        set(groot, "defaultAxesYColor", c.black);
        set(groot, "defaultAxesTickLength", [0 0]);
        set(groot, "defaultAxesXTick", []);
        set(groot, "defaultAxesYTick", []);
    otherwise
        error("me3017_style: register must be ""data"" or ""sketch"".");
end
end
