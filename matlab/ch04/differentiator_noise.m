% Differentiating a noisy signal: the ideal derivative G(s) = s versus the
% proper approximation s/(tau*s + 1). ME 3017, Unit 4. Uses the Control System Toolbox (lsim).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

noise = 0.03;    % noise size epsilon
tau = 0.2;       % filter time constant (s)

t = linspace(0, 10, 5001)';
ws = [40 53 67 81];                     % noise frequencies (rad/s)
n = mean(sin(t * ws), 2);
u = sin(t) + noise * n;

du_ideal = gradient(u, t);              % what G(s) = s would output
du_real = lsim(tf([1 0], [tau 1]), u, t);

figure; hold on;
plot(t, du_ideal, "LineWidth", 1.25, "DisplayName", "ideal derivative");
plot(t, du_real, "DisplayName", "$s/(\tau s + 1)$");
plot(t, cos(t), "--", "Color", c.gray, "LineWidth", 1.5, "DisplayName", "true derivative $\cos t$");
ylim([-4 4]);
xlabel("time $t$ (s)"); ylabel("derivative"); legend("Location", "best");
