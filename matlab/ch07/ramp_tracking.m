% Ramp response of a first-order system, 1/(T s + 1): a radar dish
% following an airplane that moves at a constant rate. ME 3017, Unit 7.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

T = 1;        % time constant (s)
r = 15;       % airplane rate (deg/s)

G = tf(1, [T 1]);
t = linspace(0, 180/r, 800);
u = r*t;                      % ramp input
theta = lsim(G, u, t);

figure; hold on;
plot(t, u, "--", "Color", c.gray);
plot(t, theta);
legend("airplane angle $u(t)$", "dish angle $\theta(t)$", "Location", "northwest");
xlabel("time $t$ (s)"); ylabel("angle (degrees)");
fprintf("final error: %.2f deg; rT = %.2f deg\n", u(end) - theta(end), r*T);
