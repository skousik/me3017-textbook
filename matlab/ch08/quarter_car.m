% Quarter-car model on a rippled road: gain from road height to body height.
% ME 3017, Unit 8. Uses the Control System Toolbox (tf, bode, freqresp, lsim).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 400; k = 20000;            % quarter of the car's mass (kg), spring (N/m)
zeta = 0.3;                    % damping ratio
b = 2*zeta*sqrt(k*m);          % damper (N s/m)
G = tf([b k], [m b k]);        % X(s)/P(s)

lambda = 4; amp = 0.02;        % ripple spacing (m) and height (m)
v = 30 / 3.6;                  % speed (m/s)
w = 2*pi*v/lambda;             % road frequency (rad/s)
fprintf("road frequency %.2f rad/s, gain %.2f, natural frequency %.2f rad/s\n", ...
    w, abs(freqresp(G, w)), sqrt(k/m));

figure; bode(G); grid on;

t = (0:0.002:6)';
p = amp*sin(w*t);
x = lsim(G, p, t);
figure; hold on;
plot(t, 100*p, "Color", c.gray, "DisplayName", "road height $p$");
plot(t, 100*x, "Color", c.blue, "DisplayName", "body height $x$");
xlabel("time $t$ (s)"); ylabel("height (cm)"); legend("Location", "best");
