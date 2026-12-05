% Step response of a motor, G(s) = 1/(J s + b), with its time constant
% T = J/b marked. ME 3017, Unit 7.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

J = 2;        % moment of inertia (kg m^2)
b = 1;        % bearing damping (N m s/rad)
a = 2;        % torque step (N m)

T = J/b;                      % time constant (s)
G = tf(1, [J b]);             % Omega(s) / torque(s)
t = linspace(0, max(5, 5*T), 800);
w = a * step(G, t);           % linearity: scale the unit step response

figure; hold on;
plot(t, w);
yline(a/b, "--", "Color", c.gray, "LineWidth", 1.5);
xline(T, "--", "t = T", "Color", c.purple, "LineWidth", 1.5);
xline(4*T, "--", "t = 4T", "Color", c.series_gold, "LineWidth", 1.5);
plot(T, 0.632*a/b, "o", "Color", c.purple, "MarkerSize", 8);
plot(4*T, 0.982*a/b, "o", "Color", c.series_gold, "MarkerSize", 8);
xlabel("time $t$ (s)"); ylabel("angular velocity $\omega$ (rad/s)");
fprintf("T = %.3f s, settling time 4T = %.3f s\n", T, 4*T);
