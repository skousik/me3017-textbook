% Open-loop and closed-loop position control of a spring-mass-damper.
% ME 3017, Unit 11.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 1; b = 1.5;
k = 3;          % true spring constant (N/m); the model says khat
khat = 2;       % spring constant the open-loop controller was designed with
d0 = 0.5;       % disturbance force (N) that switches on at t = 10 s
a = 1;          % target position (m)
kp = 6; ki = 4; % PI gains

d = @(t) d0*(t >= 10);
% Open loop: u = khat*a. State (x, v).
[t1, z1] = ode45(@(t, z) [z(2); (khat*a + d(t) - b*z(2) - k*z(1))/m], [0 20], [0; 0], odeset("MaxStep", 0.01));
% Closed loop: u = kp*e + ki*integral(e), e = a - x. State (x, v, integral of e).
f = @(t, z) [z(2); (kp*(a - z(1)) + ki*z(3) + d(t) - b*z(2) - k*z(1))/m; a - z(1)];
[t2, z2] = ode45(f, [0 20], [0; 0; 0], odeset("MaxStep", 0.01));

figure; hold on;
plot(t1, z1(:, 1), "Color", c.blue, "DisplayName", "open loop");
plot(t2, z2(:, 1), "Color", c.orange, "DisplayName", "closed loop (PI)");
yline(a, "--", "Color", c.gray, "DisplayName", "target");
xlabel("time $t$ (s)"); ylabel("position $x$ (m)"); legend("Location", "best");
