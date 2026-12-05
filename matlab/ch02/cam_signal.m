% A cam follower's lift built from shifted ramps and a step.
% ME 3017, Unit 2.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c_style = me3017_style("data");

a = 1;  b = 3;  c = 1;        % rise start (s), drop time (s), lift (cm)
step = @(t) double(t >= 0);   % unit step 1(t)
t = linspace(0, 4, 1601);

ramp_up   =  c/(b - a)*(t - a).*step(t - a);
ramp_down = -c/(b - a)*(t - b).*step(t - b);
drop      = -c*step(t - b);
f_sum = ramp_up + ramp_down + drop;

figure; hold on;
plot(t, ramp_up, "LineWidth", 1.5, "DisplayName", "ramp at $a$");
plot(t, ramp_down, "LineWidth", 1.5, "DisplayName", "negative ramp at $b$");
plot(t, drop, "LineWidth", 1.5, "DisplayName", "negative step at $b$");
plot(t, f_sum, "Color", c_style.navy, "DisplayName", "sum $f(t)$");
xlabel("time $t$ (s)"); ylabel("lift (cm)"); legend("Location", "best");

% Its transform, by linearity and the time-shift property:
syms s
F = c/(b - a)*(exp(-a*s) - exp(-b*s))/s^2 - c*exp(-b*s)/s
