% PID altitude control of a drone: m x'' = u - m g, thrust limited to [0, 40] N.
% ME 3017, Unit 12.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

kp = 20; ki = 10; kd = 6;   % PID gains (derivative acts on the measured climb rate)
m = 1; g = 9.81;            % mass (kg)
r = 2; x0 = 1;              % target altitude and release altitude (m)
uMax = 40;

% State (x, v, integral of e). The integrator pauses while the thrust saturates.
thrust = @(z) min(max(kp*(r - z(1)) + ki*z(3) - kd*z(2), 0), uMax);
sat = @(z) thrust(z) ~= kp*(r - z(1)) + ki*z(3) - kd*z(2);
f = @(t, z) [z(2); thrust(z)/m - g; (r - z(1))*~sat(z)];
[t, z] = ode45(f, [0 15], [x0; 0; 0], odeset("MaxStep", 0.005));

figure; hold on;
plot(t, z(:, 1), "Color", c.blue, "DisplayName", "altitude");
yline(r, "--", "Color", c.gray, "DisplayName", "target");
xlabel("time $t$ (s)"); ylabel("altitude $x$ (m)"); legend("Location", "best");

% Closed-loop poles of the linear model (no saturation): m s^3 + kd s^2 + kp s + ki.
disp(roots([m kd kp ki]))
