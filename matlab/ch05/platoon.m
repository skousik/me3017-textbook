% Three cars with adaptive cruise control, as a six-state model.
% ME 3017, Unit 5.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

kp = 0.5;     % gap gain (1/s^2)
kd = 0.8;     % speed gain (1/s); try 0.4
L = 4.5; d = 10; v0 = 20;    % car length, desired gap, initial speed

% State z = (x1, v1, x2, v2, x3, v3); the lead car's acceleration is the input.
A = [0 1 0 0 0 0;
     0 0 0 0 0 0;
     0 0 0 1 0 0;
     kp kd -kp -kd 0 0;
     0 0 0 0 0 1;
     0 0 kp kd -kp -kd];
B = [0; 1; 0; 0; 0; 0];
w = [0; 0; 0; -kp*(L + d); 0; -kp*(L + d)];    % constant term from the gap set point
lead = @(t) -3*(t >= 2 & t < 6) + 2*(t >= 12 & t < 18);

[t, z] = ode45(@(t, z) A*z + B*lead(t) + w, [0 25], [0; v0; -(L + d); v0; -2*(L + d); v0], odeset("MaxStep", 0.01));
figure; hold on;
plot(t, z(:, 1) - z(:, 3) - L, "Color", c.orange, "DisplayName", "gap ahead of car 2");
plot(t, z(:, 3) - z(:, 5) - L, "Color", c.purple, "DisplayName", "gap ahead of car 3");
yline(0, "Color", c.gray, "HandleVisibility", "off");
xlabel("time $t$ (s)"); ylabel("bumper gap (m)"); legend("Location", "best");
