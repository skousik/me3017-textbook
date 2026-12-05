% Nyquist plot of a pendulum under delayed proportional feedback, and its closed-loop response.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 0.2; g = 9.81;
ell = 0.5;                % length (m)
b = 0.1;                  % pivot friction (N m s)
K = 0.5;                  % gain (N m/rad); try 1.2
T = 0.1;                  % delay (s)

J = m*ell^2;
L = tf(K, [J b m*g*ell], "InputDelay", T);
figure; nyquist(L); grid on;
[Gm, Pm] = margin(L);
fprintf("the loop gain can grow by a factor of %.3f before the closed loop goes unstable\n", Gm);

% Closed loop: the commanded angle steps to 0.2 rad (linear model).
figure; step(0.2*feedback(L, 1), 10);
ylabel("angle \theta (rad)");
