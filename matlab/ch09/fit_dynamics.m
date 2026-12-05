% Identify a linear model v' = a v + b of a car near 10 m/s from noisy
% measurements, and compare it with the linearization. ME 3017, Unit 9.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 1; c_d = 1; f = 100;     % mass (kg), drag (kg/m), driving force (N)
w = 2;                       % spread of the measured speeds (m/s)
sigma = 10;                  % measurement noise (m/s^2)

rng(77);
v = 10 + w*(2*rand(40, 1) - 1);                          % measured speeds
vdot = (f - c_d*v.^2)/m + sigma*randn(40, 1);            % measured accelerations

theta = [v, ones(size(v))] \ vdot;
fprintf("fitted slope a = %.2f 1/s (linearization: %.0f 1/s)\n", theta(1), -2*c_d*10/m);
fprintf("predicted equilibrium speed -b/a = %.2f m/s\n", -theta(2)/theta(1));

vv = linspace(0, 20, 200);
figure; hold on;
plot(v, vdot, "o", "Color", c.navy, "MarkerFaceColor", c.navy, "MarkerSize", 4);
plot(vv, (f - c_d*vv.^2)/m, "Color", c.gray);
plot(vv, theta(1)*vv + theta(2));
ylim([-300 150]);
xlabel("speed $v$ (m/s)"); ylabel("acceleration $\dot{v}$ (m/s$^2$)");
legend("measurements", "true model", "least-squares line");
