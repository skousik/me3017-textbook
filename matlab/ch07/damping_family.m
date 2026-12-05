% Free response of x'' + 2 zeta wn x' + wn^2 x = 0 from x(0) = 1, x'(0) = 0
% for several damping ratios. ME 3017, Unit 7.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

wn = 4;                           % natural frequency (rad/s)
zetas = [0.5 0.7 1 1.5 5];        % damping ratios
t_final = 6;                      % end time (s); not "tf", which is a function

figure; hold on;
for zeta = zetas
    f = @(t, z) [z(2); -2*zeta*wn*z(2) - wn^2*z(1)];
    [t, z] = ode45(f, [0 t_final], [1; 0], odeset("RelTol", 1e-8));
    plot(t, z(:, 1), "DisplayName", sprintf("\\zeta = %g", zeta));
end
legend;
xlabel("time $t$ (s)"); ylabel("position $x$ (m)");
