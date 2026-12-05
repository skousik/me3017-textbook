% Quarter car over a pothole: the wheel follows the road, and the body
% responds through the suspension's spring and damper. ME 3017, Unit 7.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

depth = 0.08;     % pothole depth (m)
v = 4;            % car speed (m/s)
zeta = 0.2;       % damping ratio of the suspension
wn = 8;           % natural frequency of the body (rad/s)
x0 = 3; L = 1.2; edge = 0.15;     % pothole start, length, edge width (m)

road = @(x) interp1([-1e3, x0, x0+edge, x0+L-edge, x0+L, 1e3], ...
                    [0, 0, -depth, -depth, 0, 0], x);
droad = @(x) (road(x + 1e-4) - road(x - 1e-4)) / 2e-4;
f = @(t, s) [s(2); -wn^2*(s(1) - road(v*t)) - 2*zeta*wn*(s(2) - v*droad(v*t))];

tEnd = (x0 + L)/v + 2.5;
[t, s] = ode45(f, [0 tEnd], [0; 0], odeset("MaxStep", 1e-3));
comp = road(v*t) - s(:, 1);       % suspension compression (m)

figure; hold on;
plot(t, 100*comp);
yline(9, "Color", c.orange, "LineWidth", 1.5, "Label", "bump stop");
xlabel("time $t$ (s)"); ylabel("suspension compression (cm)");
fprintf("largest compression: %.2f cm\n", 100*max(comp));
