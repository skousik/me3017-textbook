% Step response of a spring-mass-damper scaled to unit DC gain,
% k/(m s^2 + b s + k), with its specifications. ME 3017, Unit 7.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 1; b = 2; k = 10;     % mass (kg), damping (N s/m), stiffness (N/m)
a = 3;                    % step size

wn = sqrt(k/m);
zeta = b/(2*sqrt(m*k));
wd = wn*sqrt(1 - zeta^2);
G = tf(k, [m b k]);

[x, t] = step(a*G, 10);
figure; plot(t, x);
yline(a, "--", "Color", c.gray, "LineWidth", 1.5);
xlabel("time $t$ (s)"); ylabel("response $x(t)$");

info = stepinfo(a*G, "SettlingTimeThreshold", 0.02);
fprintf("measured: tp = %.3f s, Mp = %.1f%%, ts = %.3f s\n", ...
        info.PeakTime, info.Overshoot, info.SettlingTime);
fprintf("formulas: tp = %.3f s, Mp = %.1f%%, ts = %.3f s\n", ...
        pi/wd, 100*exp(-zeta*pi/sqrt(1 - zeta^2)), 4/(zeta*wn));
