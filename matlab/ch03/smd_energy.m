% Energy bookkeeping for m*xdd + b*xd + k*x = u(t)
% ME 3017, Unit 3. Checks that T + V + D = E0 + W at every instant.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m  = 1.0;    % mass (kg)
b  = 0.5;    % damping constant (N*s/m)
k  = 4.0;    % spring constant (N/m)
x0 = 0.5;    % initial position (m)
v0 = 0.0;    % initial velocity (m/s)
F0 = 0.0;    % size of the step input force (N)

u = @(t) F0 + 0*t;
f = @(t, z) [z(2); (u(t) - b*z(2) - k*z(1))/m];
[t, z] = ode45(f, [0 10], [x0; v0], odeset("MaxStep", 0.01, "RelTol", 1e-8));
x = z(:, 1);  v = z(:, 2);

T = 0.5*m*v.^2;                        % kinetic energy (J)
V = 0.5*k*x.^2;                        % spring potential energy (J)
D = cumtrapz(t, b*v.^2);               % energy dissipated by the damper (J)
W = cumtrapz(t, u(t).*v);              % work done by the input force (J)
E0 = T(1) + V(1);

figure; hold on;
plot(t, T, "DisplayName", "kinetic $T$");
plot(t, V, "DisplayName", "potential $V$");
plot(t, D, "DisplayName", "dissipated $D$");
plot(t, W, "DisplayName", "input work $W$");
xlabel("time $t$ (s)"); ylabel("energy (J)"); legend("Location", "best");
fprintf("max |T + V + D - E0 - W| = %.2e J\n", max(abs(T + V + D - E0 - W)));
