% Spring-mass-damper response: m*xdd + b*xd + k*x = u(t)
% ME 3017, Unit 3. Set the parameters to match the sliders on the web page.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));  % finds me3017_style.m
c = me3017_style("data");

m  = 1.0;    % mass (kg)
b  = 0.5;    % damping constant (N*s/m)
k  = 4.0;    % spring constant (N/m)
x0 = 0.5;    % initial position (m)
v0 = 0.0;    % initial velocity (m/s)
F0 = 0.0;    % size of the step input force (N)

u = @(t) F0;                          % input force (N); try F0*sin(2*t)
f = @(t, z) [z(2); (u(t) - b*z(2) - k*z(1))/m];

[t, z] = ode45(f, [0 10], [x0; v0], odeset("MaxStep", 0.01));

figure;
plot(t, z(:, 1));
xlabel("time $t$ (s)");
ylabel("position $x$ (m)");
