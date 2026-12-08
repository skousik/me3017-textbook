% Level of a tank with an orifice outlet after a step in the inflow,
% from the nonlinear model and from its linearization.
% ME 3017, Unit 11.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

A = 1;          % tank area (m^2)
k = 0.002;      % orifice coefficient, q_o = k sqrt(h) (m^2.5/s)
qBar = 0.002;   % steady inflow before the step (m^3/s)
dq = 0.001;     % step in the inflow (m^3/s)

hBar = (qBar/k)^2;          % steady level, where k sqrt(h) = qBar (m)
R = 2*hBar/qBar;            % linearized resistance, dh/dq at the operating point (s/m^2)
tau = R*A;                  % time constant (s)
qi = qBar + dq;

f = @(t, h) (qi - k*sqrt(max(h, 0)))/A;    % A dh/dt = q_i - k sqrt(h)
t = linspace(0, 7200, 1201);
[t, h] = ode45(f, t, hBar);
hLin = hBar + R*dq*(1 - exp(-t/tau));      % RA d(dh)/dt + dh = R dq

figure;
plot(t/60, h); hold on;
plot(t/60, hLin, "--", "Color", c.orange);
xlabel("time $t$ (min)"); ylabel("level $h$ (m)");
legend("nonlinear", "linearized", "Location", "southeast");
fprintf("R = %.4g s/m^2, tau = RA = %.4g s\n", R, tau);
fprintf("final level: nonlinear %.3g m, linearized %.3g m\n", (qi/k)^2, hBar + R*dq);
