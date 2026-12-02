% Free response of xdd + 2*zeta*wn*xd + wn^2*x = 0 for several damping ratios
% ME 3017, Unit 3.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

wn = 2.0;                    % natural frequency (rad/s)
x0 = 1.0;  v0 = 0.0;         % initial conditions
zetas = [0.1 0.3 1.0 2.0];   % damping ratios to compare (at most four)

figure; hold on;
for zeta = zetas
    f = @(t, z) [z(2); -2*zeta*wn*z(2) - wn^2*z(1)];
    [t, z] = ode45(f, [0 10], [x0; v0], odeset("MaxStep", 0.01));
    plot(t, z(:, 1), "DisplayName", sprintf("$\\zeta = %.1f$", zeta));
end
xlabel("time $t$ (s)"); ylabel("position $x$ (m)"); legend;
