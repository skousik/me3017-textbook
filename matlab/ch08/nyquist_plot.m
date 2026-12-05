% Nyquist plot of the pendulum of Demo 8.2, and G(jw) at one frequency.
% ME 3017, Unit 8.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 0.2; g = 9.81;
ell = 0.5;                % length (m)
b = 0.04;                 % pivot friction (N m s)
w = 2;                    % frequency (rad/s)

J = m*ell^2;
G = tf(1, [J b m*g*ell]);
figure; nyquist(G); grid on;
Gw = evalfr(G, 1j*w);
fprintf("G(j%.2f) = %.4f %+.4fj rad/(N m): gain %.4f, phase %.1f deg\n", w, real(Gw), imag(Gw), abs(Gw), rad2deg(angle(Gw)));
figure; bode(G); grid on;
